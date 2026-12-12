import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const CASE = "33333333-3333-4333-8333-333333333333"
const OWNER = "11111111-1111-4111-8111-111111111111"
const TOKEN = "a".repeat(43)

const state = vi.hoisted(() => ({
  documentCount: 0,
  art9Facts: 0,
  inserts: [] as Array<{ table: string; payload: unknown }>,
  rpcCalls: [] as Array<{ name: string; payload: unknown }>,
  rpcError: null as { code?: string } | null,
  storageUploads: 0,
}))

vi.mock("./invite", () => ({ findCaseInvite: vi.fn(async () => ({ caseId: "33333333-3333-4333-8333-333333333333", ownerId: "11111111-1111-4111-8111-111111111111" })) }))

vi.mock("@/lib/horizon/intake/document", () => ({
  caseDocumentStoragePath: () => "owner/case/doc/file.pdf",
  validateCaseDocumentFile: async () => ({ ok: true, value: { name: "file.pdf", mime: "application/pdf", sizeBytes: 4 } }),
}))

vi.mock("@/lib/office/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: { from: () => ({ upload: async () => { state.storageUploads += 1; return { error: null } }, remove: async () => ({ error: null }) }) },
    rpc: async (name: string, payload: unknown) => {
      state.rpcCalls.push({ name, payload })
      return { data: "fact-1", error: state.rpcError }
    },
    from: (table: string) => {
      let op = "select"
      let payload: unknown
      const result = () => {
        if (op === "insert") {
          state.inserts.push({ table, payload })
          return { data: { id: "doc-1" }, error: null }
        }
        if (table === "cases") return { data: { id: CASE, owner_id: OWNER, title: "Welcome Desk · Ana", institution: null, conversation_locale: "ro" }, error: null }
        if (table === "source_documents") return { data: null, count: state.documentCount, error: null }
        if (table === "extracted_facts") return { data: Array.from({ length: state.art9Facts }, (_, i) => ({ id: `f${i}` })), error: null }
        return { data: [], error: null }
      }
      const chain: Record<string, unknown> = {
        select: () => chain,
        insert: (value: unknown) => { op = "insert"; payload = value; return chain },
        eq: () => chain,
        limit: () => chain,
        single: async () => result(),
        maybeSingle: async () => result(),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve(result()).then(resolve),
      }
      return chain
    },
  }),
}))

import { MAX_DOCUMENTS_PER_INVITED_CASE, saveInvitedDocument } from "./invite-upload"

const file = () => new File([new Uint8Array([37, 80, 68, 70])], "file.pdf", { type: "application/pdf" })

describe("saveInvitedDocument limits (audit L5)", () => {
  beforeEach(() => {
    state.documentCount = 0
    state.art9Facts = 0
    state.inserts = []
    state.rpcCalls = []
    state.rpcError = null
    state.storageUploads = 0
  })

  it("refuses an upload once the case holds the maximum number of documents", async () => {
    state.documentCount = MAX_DOCUMENTS_PER_INVITED_CASE
    const result = await saveInvitedDocument({ token: TOKEN, step: "anmeldung", consent: null, file: file() })
    expect(result).toEqual({ ok: false, error: "UPLOAD_LIMIT_REACHED" })
    expect(state.inserts).toHaveLength(0)
  })

  it("records the Art. 9 consent only once per case", async () => {
    state.art9Facts = 1
    const result = await saveInvitedDocument({ token: TOKEN, step: "krankenkasse", consent: "yes", file: file() })
    expect(result).toEqual({ ok: true })
    expect(state.inserts.filter((row) => row.table === "extracted_facts")).toHaveLength(0)
    expect(state.rpcCalls).toHaveLength(0)
  })

  it("records Art. 9 consent through its dedicated RPC before the first sensitive upload", async () => {
    const result = await saveInvitedDocument({ token: TOKEN, step: "krankenkasse", consent: "yes", file: file() })
    expect(result).toEqual({ ok: true })
    expect(state.inserts.filter((row) => row.table === "extracted_facts")).toHaveLength(0)
    expect(state.rpcCalls).toHaveLength(1)
    expect(state.rpcCalls[0]).toMatchObject({
      name: "welcome_desk_record_worker_art9_consent",
      payload: {
        p_owner_id: OWNER,
        p_case_id: CASE,
        p_evidence: "welcome-desk-art9-v1",
      },
    })
  })

  it("fails closed before storage when the consent RPC is unavailable", async () => {
    state.rpcError = { code: "PGRST202" }
    const result = await saveInvitedDocument({ token: TOKEN, step: "krankenkasse", consent: "yes", file: file() })
    expect(result).toEqual({ ok: false, error: "UPLOAD_FAILED" })
    expect(state.storageUploads).toBe(0)
    expect(state.inserts.filter((row) => row.table === "source_documents")).toHaveLength(0)
  })
})
