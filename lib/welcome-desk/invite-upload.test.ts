import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const CASE = "33333333-3333-4333-8333-333333333333"
const OWNER = "11111111-1111-4111-8111-111111111111"
const TOKEN = "a".repeat(43)

const state = vi.hoisted(() => ({
  documentCount: 0,
  art9Facts: 0,
  inserts: [] as Array<{ table: string; payload: unknown }>,
}))

vi.mock("./invite", () => ({ findCaseInvite: vi.fn(async () => ({ caseId: "33333333-3333-4333-8333-333333333333", ownerId: "11111111-1111-4111-8111-111111111111" })) }))

vi.mock("@/lib/horizon/intake/document", () => ({
  caseDocumentStoragePath: () => "owner/case/doc/file.pdf",
  validateCaseDocumentFile: async () => ({ ok: true, value: { name: "file.pdf", mime: "application/pdf", sizeBytes: 4 } }),
}))

vi.mock("@/lib/office/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) },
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
  })

  it("records the Art. 9 consent on the first sensitive upload", async () => {
    const result = await saveInvitedDocument({ token: TOKEN, step: "krankenkasse", consent: "yes", file: file() })
    expect(result).toEqual({ ok: true })
    expect(state.inserts.filter((row) => row.table === "extracted_facts")).toHaveLength(1)
  })
})
