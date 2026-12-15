import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { PDFDocument, StandardFonts } from "pdf-lib"

const inserts: Array<{ table: string; payload: Record<string, unknown> }> = []

let bytes = new Uint8Array()
let sha = ""

async function createPdfFixture(): Promise<Uint8Array<ArrayBuffer>> {
  const document = await PDFDocument.create()
  const page = document.addPage([595, 842])
  const font = await document.embedFont(StandardFonts.Helvetica)
  page.drawText("Nachweisgesetz Arbeitsvertrag Unterschrift", { x: 40, y: 780, size: 12, font })
  return new Uint8Array(await document.save())
}

function makeAdmin() {
  const doc = {
    id: "doc-1",
    candidate_id: "11111111-1111-1111-1111-111111111111",
    organization_id: "org-1",
    document_kind: "paper_signature",
    processing_status: "uploaded",
    paper_signed: false,
    storage_path: "org-1/cand-1/doc-1/nachwg.pdf",
    sha256: sha,
    source_provenance: "nachwg_section_2_1_contract",
    mime: "application/pdf",
    size_bytes: bytes.byteLength,
  }
  return {
    from(table: string) {
      if (table === "welcome_desk_candidate_documents") {
        return {
          select() {
            return { eq() { return { eq() { return { eq() { return { maybeSingle: async () => ({ data: doc, error: null }) } } } } } } }
          },
          update() {
            return { eq() { return { eq() { return { eq() { return Promise.resolve({ data: null, error: null }) } } } } } }
          },
        }
      }
      if (table === "welcome_desk_candidate_agent_events") {
        return {
          insert(payload: Record<string, unknown>) {
            inserts.push({ table, payload })
            const row = { data: { id: `evt-${inserts.length}`, ...payload, created_at: "2026-12-07T00:00:00Z" }, error: null }
            return {
              select() { return { maybeSingle: async () => row } },
              then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(resolve),
            }
          },
        }
      }
      if (table === "organization_members") {
        return { select() { return { eq() { return { in: async () => ({ data: [], error: null }) } } } } }
      }
      return { insert: async () => ({ data: null, error: null }) }
    },
    storage: {
      from() {
        return {
          download: async () => ({ data: new Blob([bytes], { type: "application/pdf" }), error: null }),
        }
      },
    },
    auth: { admin: { listUsers: async () => ({ data: { users: [] } }) } },
  }
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) } }),
}))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => makeAdmin() }))
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, retryAfter: 0 }) }))
vi.mock("@/lib/welcome-desk/candidate-server", () => ({
  authorizeCandidateHiringAccess: async () => ({ kind: "ok", organizationId: "org-1", role: "owner", candidate: { id: "11111111-1111-1111-1111-111111111111" } }),
}))
vi.mock("@/lib/welcome-desk/notifications", () => ({
  dispatchWelcomeDeskNotification: async () => ({ inApp: { inserted: 0, skipped: true }, webhook: { sent: false, skipped: true }, email: { sent: 0, skipped: true } }),
  listOrgAdminRecipients: async () => ["user-1"],
}))

import { PATCH } from "@/app/api/horizon/welcome-desk/candidates/[id]/documents/[documentId]/route"

vi.mock("server-only", () => ({}))

describe("WD-06 extraction route integration", () => {
  beforeEach(async () => {
    inserts.length = 0
    bytes = await createPdfFixture()
    sha = createHash("sha256").update(bytes).digest("hex")
    vi.stubEnv("AI_BASE_URL", "")
    vi.stubEnv("AI_API_KEY", "")
    vi.stubEnv("AI_MODEL", "")
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ENABLED", "false")
  })

  it("records auditable extraction evidence and a pending human approval without auto-advancing the candidate", async () => {
    const request = new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ action: "extract" }) })
    const response = await PATCH(request, { params: Promise.resolve({ id: "11111111-1111-1111-1111-111111111111", documentId: "22222222-2222-2222-2222-222222222222" }) })
    expect(response.status).toBe(200)
    const body = await response.json() as { extraction?: { provenance?: { sha256?: string; extractionVersion?: string; verifiedMime?: string; verifiedSizeBytes?: number } }; reviewEvent?: { event_type?: string }; candidateStageChanged?: boolean }

    expect(body.candidateStageChanged).toBe(false)
    expect(body.extraction?.provenance?.sha256).toBe(sha)
    expect(body.extraction?.provenance?.verifiedMime).toBe("application/pdf")
    expect(body.extraction?.provenance?.verifiedSizeBytes).toBe(bytes.byteLength)
    expect((body.extraction as { extractionMode?: string })?.extractionMode).toBe("pdf_text_extraction")
    expect(body.extraction?.provenance?.extractionVersion).toBe("wd-doc-extract-v3")
    expect(body.reviewEvent?.event_type).toBe("review_requested")

    const eventTypes = inserts.filter((i) => i.table === "welcome_desk_candidate_agent_events").map((i) => i.payload.event_type)
    expect(eventTypes).toContain("document_extracted")
    expect(eventTypes).toContain("review_requested")

    const reviewInsert = inserts.find((i) => i.payload.event_type === "review_requested")
    expect(reviewInsert?.payload.action).toMatchObject({ requires_human_approval: true, auto_reject: false, auto_stage_advance: false })
    expect(reviewInsert?.payload.approval).toBeNull()
    expect(reviewInsert?.payload.outcome).toMatchObject({ status: "pending_human_review", candidate_stage_changed: false })
  })
})
