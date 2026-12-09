import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  user: { id: "user-1" } as { id: string } | null,
  rows: [] as Array<Record<string, unknown>>,
  selectError: null as { code?: string; message?: string } | null,
  updates: [] as Array<{ filters: Array<[string, unknown]> }>,
}))

function query(result: () => unknown, filters: Array<[string, unknown]> = []) {
  const chain: Record<string, unknown> = {}
  for (const name of ["select", "order", "limit"]) chain[name] = () => chain
  for (const name of ["eq", "in", "is"]) chain[name] = (column: string, value: unknown) => { filters.push([`${name}:${column}`, value]); return chain }
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve)
  return chain
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => query(() => ({ data: state.selectError ? null : state.rows, error: state.selectError })),
  }),
}))
vi.mock("@/lib/office/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: () => {
        const filters: Array<[string, unknown]> = []
        state.updates.push({ filters })
        return query(() => ({ error: null }), filters)
      },
    }),
  }),
}))
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, retryAfter: 0 }) }))

import { GET, PATCH } from "./route"

const ID = "11111111-1111-4111-8111-111111111111"

beforeEach(() => {
  state.user = { id: "user-1" }
  state.rows = []
  state.selectError = null
  state.updates = []
})

describe("Welcome Desk manager notifications inbox", () => {
  it("requires a session", async () => {
    state.user = null
    expect((await GET()).status).toBe(401)
  })

  it("returns the caller's notifications with an unread count", async () => {
    state.rows = [{ id: ID, read_at: null }, { id: "x", read_at: "2026-12-09T10:00:00Z" }]
    const body = await (await GET()).json()
    expect(body.unread).toBe(1)
    expect(body.notifications).toHaveLength(2)
  })

  it("reports a missing table as not provisioned, not as an empty inbox", async () => {
    state.selectError = { code: "PGRST205", message: "Could not find the table in the schema cache" }
    const response = await GET()
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe("NOTIFICATIONS_NOT_PROVISIONED")
  })

  it("marks only the caller's own notifications as read", async () => {
    const response = await PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ ids: [ID] }) }))
    expect(response.status).toBe(200)
    expect(state.updates[0].filters).toContainEqual(["eq:recipient_user_id", "user-1"])
  })

  it("rejects malformed ids", async () => {
    const response = await PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ ids: ["nope"] }) }))
    expect(response.status).toBe(400)
  })
})
