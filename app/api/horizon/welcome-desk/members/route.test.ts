import { beforeEach, describe, expect, it, vi } from "vitest"

const ORG = "11111111-1111-4111-8111-111111111111"
const OTHER = "22222222-2222-4222-8222-222222222222"
const ME = "33333333-3333-4333-8333-333333333333"
const WORKER = "44444444-4444-4444-8444-444444444444"
const OWNER2 = "55555555-5555-4555-8555-555555555555"

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  memberships: [] as Array<{ organization_id: string; role: string }>,
  roster: [] as Array<{ user_id: string; role: string }>,
  rpc: vi.fn(),
  deleted: [] as Array<Array<[string, unknown]>>,
  deleteResult: null as null | { data: unknown; error: unknown },
}))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, retryAfter: 0 }) }))
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    rpc: state.rpc,
    from: () => {
      const filters: Array<[string, unknown]> = []
      let deleting = false
      const chain: Record<string, unknown> = {}
      chain.select = () => chain
      chain.delete = () => { deleting = true; state.deleted.push(filters); return chain }
      chain.eq = (column: string, value: unknown) => { filters.push([column, value]); return chain }
      chain.then = (resolve: (value: unknown) => unknown) => {
        if (deleting) return Promise.resolve(state.deleteResult ?? { data: [{ user_id: "x" }], error: null }).then(resolve)
        const byUser = filters.find(([column]) => column === "user_id")
        const data = byUser ? state.memberships : state.roster
        return Promise.resolve({ data, error: null }).then(resolve)
      }
      return chain
    },
  }),
}))

import { DELETE, GET, POST } from "./route"

const post = (body: unknown) => POST(new Request("http://x/api", { method: "POST", body: JSON.stringify(body) }))
const del = (body: unknown) => DELETE(new Request("http://x/api", { method: "DELETE", body: JSON.stringify(body) }))
const get = (organizationId: string) => GET(new Request(`http://x/api?organizationId=${organizationId}`))

beforeEach(() => {
  state.user = { id: ME }
  state.memberships = []
  state.roster = []
  state.rpc.mockReset()
  state.deleted = []
  state.deleteResult = null
})

describe("Welcome Desk team API authorization", () => {
  it("requires a session", async () => {
    state.user = null
    expect((await post({ organizationId: ORG, email: "a@b.de" })).status).toBe(401)
  })

  it("refuses a non-member with a generic 403 and never looks up the e-mail", async () => {
    const response = await post({ organizationId: ORG, email: "someone@example.com" })
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ code: "MEMBER_MANAGEMENT_FORBIDDEN" })
    expect(state.rpc).not.toHaveBeenCalled()
  })

  it("refuses a worker", async () => {
    state.memberships = [{ organization_id: ORG, role: "worker" }]
    expect((await post({ organizationId: ORG, email: "a@b.de" })).status).toBe(403)
    expect((await get(ORG)).status).toBe(403)
    expect(state.rpc).not.toHaveBeenCalled()
  })

  it("refuses a plain member (HR operator)", async () => {
    state.memberships = [{ organization_id: ORG, role: "member" }]
    expect((await post({ organizationId: ORG, email: "a@b.de" })).status).toBe(403)
  })

  it("refuses an admin of a different organization", async () => {
    state.memberships = [{ organization_id: OTHER, role: "admin" }]
    expect((await post({ organizationId: ORG, email: "a@b.de" })).status).toBe(403)
  })

  it("lets an admin add a worker by e-mail with the caller's session", async () => {
    state.memberships = [{ organization_id: ORG, role: "admin" }]
    state.rpc.mockResolvedValue({ data: "added", error: null })
    expect((await post({ organizationId: ORG, email: " Worker@Example.com ", role: "worker" })).status).toBe(201)
    expect(state.rpc).toHaveBeenCalledWith("add_organization_member_by_email", { p_organization_id: ORG, p_email: "worker@example.com", p_role: "worker" })
  })

  it("never assigns the owner role", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    expect((await post({ organizationId: ORG, email: "a@b.de", role: "owner" })).status).toBe(400)
    expect(state.rpc).not.toHaveBeenCalled()
  })

  it("maps unknown accounts and duplicates", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    state.rpc.mockResolvedValueOnce({ data: "not_found", error: null })
    expect((await post({ organizationId: ORG, email: "a@b.de" })).status).toBe(404)
    state.rpc.mockResolvedValueOnce({ data: "already_member", error: null })
    expect((await post({ organizationId: ORG, email: "a@b.de" })).status).toBe(409)
  })

  it("degrades to 503 before the migration is applied", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    state.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } })
    const response = await post({ organizationId: ORG, email: "a@b.de" })
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ code: "MEMBER_MANAGEMENT_UNAVAILABLE" })
  })

  it("lists the roster without e-mails before the migration", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    state.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } })
    state.roster = [{ user_id: ME, role: "owner" }, { user_id: WORKER, role: "worker" }]
    const body = await (await get(ORG)).json()
    expect(body.limited).toBe(true)
    expect(body.members).toHaveLength(2)
  })

  it("lets an admin remove a worker", async () => {
    state.memberships = [{ organization_id: ORG, role: "admin" }]
    state.roster = [{ user_id: OWNER2, role: "owner" }, { user_id: ME, role: "admin" }, { user_id: WORKER, role: "worker" }]
    expect((await del({ organizationId: ORG, userId: WORKER })).status).toBe(200)
    expect(state.deleted[0]).toEqual([["organization_id", ORG], ["user_id", WORKER]])
  })

  it("does not let an admin remove an owner", async () => {
    state.memberships = [{ organization_id: ORG, role: "admin" }]
    state.roster = [{ user_id: OWNER2, role: "owner" }, { user_id: ME, role: "admin" }]
    expect((await del({ organizationId: ORG, userId: OWNER2 })).status).toBe(403)
    expect(state.deleted).toHaveLength(0)
  })

  it("keeps the last owner, also when they try to remove themselves", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    state.roster = [{ user_id: ME, role: "owner" }, { user_id: WORKER, role: "worker" }]
    const response = await del({ organizationId: ORG, userId: ME })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ code: "LAST_OWNER" })
    expect(state.deleted).toHaveLength(0)
  })

  it("lets an owner remove themselves when another owner remains", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    state.roster = [{ user_id: ME, role: "owner" }, { user_id: OWNER2, role: "owner" }]
    expect((await del({ organizationId: ORG, userId: ME })).status).toBe(200)
  })

  it("maps the database last-owner trigger to 409", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    state.roster = [{ user_id: ME, role: "owner" }, { user_id: OWNER2, role: "owner" }]
    state.deleteResult = { data: null, error: { code: "23514" } }
    expect((await del({ organizationId: ORG, userId: OWNER2 })).status).toBe(409)
  })

  it("treats an RLS-hidden delete as forbidden", async () => {
    state.memberships = [{ organization_id: ORG, role: "owner" }]
    state.roster = [{ user_id: ME, role: "owner" }, { user_id: WORKER, role: "worker" }]
    state.deleteResult = { data: [], error: null }
    expect((await del({ organizationId: ORG, userId: WORKER })).status).toBe(403)
  })

  it("refuses a worker who tries to remove someone", async () => {
    state.memberships = [{ organization_id: ORG, role: "worker" }]
    expect((await del({ organizationId: ORG, userId: OWNER2 })).status).toBe(403)
    expect(state.deleted).toHaveLength(0)
  })
})
