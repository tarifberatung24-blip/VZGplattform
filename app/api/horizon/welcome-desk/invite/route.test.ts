import { beforeEach, describe, expect, it, vi } from "vitest"

type Call = { table: string; method: string; args: unknown[] }
const adminCalls: Call[] = []
const auth = vi.hoisted(() => ({
  user: { id: "11111111-1111-4111-8111-111111111111" } as { id: string } | null,
  authorization: { kind: "allowed" } as
    | { kind: "allowed"; caseRecord: { id: string; owner_id: string } }
    | { kind: "not_found" }
    | { kind: "forbidden" }
    | { kind: "unavailable" },
}))

const CASE = "33333333-3333-4333-8333-333333333333"
const OWNER = "11111111-1111-4111-8111-111111111111"

function adminBuilder(table: string) {
  const chain = {
    update: (...args: unknown[]) => record(table, "update", args),
    insert: (...args: unknown[]) => record(table, "insert", args),
    upsert: (...args: unknown[]) => record(table, "upsert", args),
    select: (...args: unknown[]) => record(table, "select", args),
    eq: (...args: unknown[]) => record(table, "eq", args),
    limit: (...args: unknown[]) => record(table, "limit", args),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (onFulfilled: (value: { data: unknown; error: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve({ data: table === "extracted_facts" ? [{ id: "fact-1" }] : null, error: null }).then(onFulfilled, onRejected),
  }
  function record(name: string, method: string, args: unknown[]) {
    adminCalls.push({ table: name, method, args })
    return chain
  }
  return chain
}

const admin = { from: (table: string) => adminBuilder(table) }
const userClient = { auth: { getUser: async () => ({ data: { user: auth.user } }) } }

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => userClient }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => (auth.user ? admin : admin) }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  authorizeWelcomeDeskCase: async () => auth.authorization,
}))

import { POST } from "./route"

function request(caseId: unknown) {
  return new Request("http://localhost/api/horizon/welcome-desk/invite", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ caseId }),
  })
}

describe("Welcome Desk invite renewal", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    adminCalls.length = 0
    auth.user = { id: OWNER }
    auth.authorization = { kind: "allowed", caseRecord: { id: CASE, owner_id: OWNER } }
  })

  it("requires authentication", async () => {
    auth.user = null
    expect((await POST(request(CASE))).status).toBe(401)
  })

  it("rejects a malformed case id", async () => {
    expect((await POST(request("nope"))).status).toBe(400)
  })

  it("refuses a case the caller is not authorized for", async () => {
    auth.authorization = { kind: "forbidden" }
    expect((await POST(request(CASE))).status).toBe(404)
    expect(adminCalls.some((call) => call.method === "upsert")).toBe(false)
  })

  it("rotates the token into the explicit invite row with a fresh TTL", async () => {
    const response = await POST(request(CASE))
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store")
    const body = await response.json() as { invitePath: string; expiresAt: string }
    expect(body.invitePath).toMatch(/^\/welcome-desk\/join\/[A-Za-z0-9_-]{43}$/)
    expect(Number.isNaN(Date.parse(body.expiresAt))).toBe(false)

    const upsert = adminCalls.find((call) => call.table === "welcome_desk_invites" && call.method === "upsert")
    const row = upsert?.args[0] as { case_id: string; owner_id: string; token_hash: string; issued_at: string; expires_at: string }
    expect(row.case_id).toBe(CASE)
    expect(row.owner_id).toBe(OWNER)
    expect(row.token_hash).toMatch(/^[a-f0-9]{64}$/)
    expect(Date.parse(row.expires_at) - Date.parse(row.issued_at)).toBe(30 * 24 * 60 * 60 * 1000)
  })
})
