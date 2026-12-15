import { beforeEach, describe, expect, it, vi } from "vitest"

const OWNER = "11111111-1111-4111-8111-111111111111"
const ADMIN = "22222222-2222-4222-8222-222222222222"
const ORG = "33333333-3333-4333-8333-333333333333"
const CANDIDATE = "44444444-4444-4444-8444-444444444444"
const DOCUMENT = "55555555-5555-4555-8555-555555555555"

const state = vi.hoisted(() => ({
  userId: "22222222-2222-4222-8222-222222222222" as string | null,
  updatedAt: "2026-12-15T03:00:00.000Z",
  insertedEvents: [] as Array<{ table: string; value: Record<string, unknown> }>,
  reviewEvent: { id: "66666666-6666-4666-8666-666666666666" } as Record<string, unknown> | null,
  notify: vi.fn(async () => ({
    inApp: { inserted: 2, skipped: false },
    webhook: { sent: false, skipped: true },
    email: { sent: 0, skipped: true },
  })),
  recipients: vi.fn(async () => [
    "11111111-1111-4111-8111-111111111111",
    "22222222-2222-4222-8222-222222222222",
  ]),
  extract: vi.fn(async () => ({
    confidence: 0.9,
    extractionMode: "text_layer",
    extracted: {},
    model: null,
    source: "document_text",
    provenance: {
      extractionVersion: "candidate-document-v1",
      verifiedMime: "application/pdf",
      verifiedSizeBytes: 4,
      contentExcerptHash: "synthetic-hash",
    },
  })),
}))

const document = {
  id: DOCUMENT,
  candidate_id: CANDIDATE,
  organization_id: ORG,
  document_kind: "identity",
  mime: "application/pdf",
  size_bytes: 4,
  sha256: "synthetic-hash",
  storage_path: `${ORG}/${CANDIDATE}/${DOCUMENT}.pdf`,
  processing_status: "pending_upload",
  safe_error_code: null,
  source_provenance: "worker_upload",
  paper_signed: false,
  human_verified_by: null,
  human_verified_at: null,
  created_at: "2026-12-15T02:00:00.000Z",
  updated_at: "2026-12-15T02:00:00.000Z",
}

function builder(table: string) {
  let mode: "select" | "update" | "insert" = "select"
  let update: Record<string, unknown> = {}
  const chain: Record<string, unknown> = {}
  const self = () => chain
  Object.assign(chain, {
    select: self,
    eq: self,
    update: (value: Record<string, unknown>) => {
      mode = "update"
      update = value
      return chain
    },
    insert: (value: Record<string, unknown>) => {
      mode = "insert"
      state.insertedEvents.push({ table, value })
      return chain
    },
    maybeSingle: async () => {
      if (table === "welcome_desk_candidate_documents" && mode === "select") return { data: document, error: null }
      if (table === "welcome_desk_candidate_documents" && mode === "update") {
        return { data: { ...document, ...update, updated_at: state.updatedAt }, error: null }
      }
      if (table === "welcome_desk_candidate_agent_events" && mode === "insert") {
        return { data: state.reviewEvent, error: null }
      }
      return { data: null, error: null }
    },
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve({ data: null, error: null }).then(resolve, reject),
  })
  return chain
}

function adminClient() {
  return {
    from: (table: string) => builder(table),
    storage: {
      from: () => ({
        download: async () => ({ data: new Blob([new Uint8Array([37, 80, 68, 70])]), error: null }),
        remove: async () => ({ error: null }),
      }),
    },
  }
}

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.userId ? { id: state.userId } : null } }) },
  }),
}))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: adminClient }))
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true }) }))
vi.mock("@/lib/welcome-desk/candidate-server", () => ({
  authorizeCandidateHiringAccess: async () => ({ kind: "allowed", organizationId: ORG, role: "admin" }),
}))
vi.mock("@/lib/welcome-desk/candidate-documents", () => ({ detectCandidateDocumentMime: () => "application/pdf" }))
vi.mock("@/lib/welcome-desk/candidate-document-extraction", () => ({
  runCandidateDocumentExtraction: state.extract,
  sha256HexBytes: async () => "synthetic-hash",
}))
vi.mock("@/lib/welcome-desk/notifications", () => ({
  dispatchWelcomeDeskNotification: state.notify,
  listOrgAdminRecipients: state.recipients,
}))

import { PATCH } from "./route"

function patch(action: string) {
  return PATCH(
    new Request("http://localhost/api/horizon/welcome-desk/candidates/documents", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    }),
    { params: Promise.resolve({ id: CANDIDATE, documentId: DOCUMENT }) },
  )
}

describe("candidate document notifications", () => {
  beforeEach(() => {
    state.userId = ADMIN
    state.updatedAt = "2026-12-15T03:00:00.000Z"
    state.insertedEvents = []
    state.reviewEvent = { id: "66666666-6666-4666-8666-666666666666" }
    state.notify.mockClear()
    state.recipients.mockClear()
    state.extract.mockClear()
  })

  it("notifies only the organization's admins after a document status change", async () => {
    const response = await patch("mark_uploaded")

    expect(response.status).toBe(200)
    expect(state.recipients).toHaveBeenCalledWith(ORG)
    expect(state.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG,
        candidateId: CANDIDATE,
        recipientUserIds: [OWNER, ADMIN],
        kind: "document_status",
        payload: { documentId: DOCUMENT, eventType: "document_uploaded" },
      }),
      expect.objectContaining({ webhook: expect.any(Object), email: expect.any(Object) }),
    )
  })

  it("notifies admins after the extraction review request is persisted", async () => {
    const response = await patch("extract")

    expect(response.status).toBe(200)
    expect(state.insertedEvents.filter((row) => row.table === "welcome_desk_candidate_agent_events")).toHaveLength(2)
    expect(state.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG,
        candidateId: CANDIDATE,
        recipientUserIds: [OWNER, ADMIN],
        kind: "review_requested",
        payload: {
          documentId: DOCUMENT,
          eventId: "66666666-6666-4666-8666-666666666666",
          eventType: "review_requested",
        },
        dedupeKey: `wd-document-review-requested:${DOCUMENT}:synthetic-hash`,
      }),
      expect.objectContaining({ webhook: expect.any(Object), email: expect.any(Object) }),
    )
  })
})
