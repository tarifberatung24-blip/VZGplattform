import { beforeEach, describe, expect, it, vi } from "vitest"

type QueryCall = { table: string; method: string; args: unknown[] }
const calls: QueryCall[] = []
let query: (table: string) => { data?: unknown; error?: unknown } = () => ({ data: null, error: null })

function builder(table: string) {
  const methods: QueryCall[] = []
  const chain = {
    select: (...args: unknown[]) => record("select", args),
    eq: (...args: unknown[]) => record("eq", args),
    order: (...args: unknown[]) => record("order", args),
    maybeSingle: () => record("maybeSingle", []),
    then: (onFulfilled: (value: { data?: unknown; error?: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(query(table)).then(onFulfilled, onRejected),
  }
  function record(method: string, args: unknown[]) {
    const call = { table, method, args }
    calls.push(call)
    methods.push(call)
    return chain
  }
  return chain
}

const USER = "11111111-1111-4111-8111-111111111111"
const CASE = "22222222-2222-4222-8222-222222222222"
const getUser = vi.fn()
const createSignedUrl = vi.fn()
const caseAccess = vi.hoisted(() => ({ allowed: true }))
const admin = {
  storage: {
    from: () => ({ createSignedUrl }),
  },
}
const client = { auth: { getUser }, from: (table: string) => builder(table) }

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => admin }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  authorizeWelcomeDeskCase: async (_supabase: unknown, userId: string, caseId: string) =>
    caseAccess.allowed && userId === USER && caseId === CASE
      ? {
          kind: "allowed",
          caseRecord: {
            id: CASE,
            owner_id: USER,
            title: "Welcome Desk · Worker · Berlin",
            conversation_locale: "de",
            horizon_module: "unterlagen_erklaeren",
            organization_id: null,
          },
          role: null,
        }
      : { kind: "not_found" },
}))

import { GET } from "./route"

const context = { params: Promise.resolve({ caseId: CASE }) }

describe("Welcome Desk employee document links", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    caseAccess.allowed = true
    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    createSignedUrl.mockImplementation((_path: string, _ttl: number, options?: { download?: boolean }) => ({
      data: { signedUrl: options?.download ? "https://storage.test/download" : "https://storage.test/view" },
      error: null,
    }))
    query = (table) => table === "cases"
      ? { data: { id: CASE } }
      : { data: [{ id: "doc-id", path: `${USER}/${CASE}/passport.pdf`, mime: "application/pdf", created_at: "2026-12-04T10:00:00Z" }] }
  })

  it("requires authentication and verifies the case belongs to the caller before signing documents", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect((await GET(new Request("http://localhost"), context)).status).toBe(401)
    expect(createSignedUrl).not.toHaveBeenCalled()

    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    caseAccess.allowed = false
    expect((await GET(new Request("http://localhost"), context)).status).toBe(404)
    expect(createSignedUrl).not.toHaveBeenCalled()
  })

  it("returns short-lived view and download URLs only for the owned case", async () => {
    const response = await GET(new Request("http://localhost"), context)
    expect(response.status).toBe(200)
    expect(calls).toContainEqual({ table: "source_documents", method: "eq", args: ["owner_id", USER] })
    expect(calls).toContainEqual({ table: "source_documents", method: "eq", args: ["case_id", CASE] })
    expect(createSignedUrl).toHaveBeenNthCalledWith(1, `${USER}/${CASE}/passport.pdf`, 300)
    expect(createSignedUrl).toHaveBeenNthCalledWith(2, `${USER}/${CASE}/passport.pdf`, 300, { download: true })
    expect(await response.json()).toMatchObject({
      documents: [{
        id: "doc-id",
        name: "passport.pdf",
        viewUrl: "https://storage.test/view",
        downloadUrl: "https://storage.test/download",
      }],
    })
  })
})
