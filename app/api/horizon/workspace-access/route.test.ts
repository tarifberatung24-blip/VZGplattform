import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  user: { id: "user-1" } as { id: string } | null,
  rows: [] as Array<{ organization_id: string; role: string }>,
  error: null as { code: string } | null,
  filters: [] as Array<[string, unknown]>,
}))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => ({
      select: () => ({
        eq: async (column: string, value: unknown) => {
          state.filters.push([column, value])
          return { data: state.error ? null : state.rows, error: state.error }
        },
      }),
    }),
  }),
}))

import { GET } from "./route"

beforeEach(() => {
  state.user = { id: "user-1" }
  state.rows = []
  state.error = null
  state.filters = []
})

describe("GET /api/horizon/workspace-access", () => {
  it("shows no agency workspace to an anonymous visitor", async () => {
    state.user = null
    expect(await (await GET()).json()).toEqual({ agency: "none" })
  })

  it("shows no agency workspace without a membership", async () => {
    expect(await (await GET()).json()).toEqual({ agency: "none" })
    expect(state.filters).toEqual([["user_id", "user-1"]])
  })

  it("fails closed when memberships cannot be read", async () => {
    state.error = { code: "42501" }
    expect(await (await GET()).json()).toEqual({ agency: "none" })
  })

  it("reports a worker membership", async () => {
    state.rows = [{ organization_id: "org-1", role: "worker" }]
    expect(await (await GET()).json()).toEqual({ agency: "worker" })
  })

  it("reports a staff membership", async () => {
    state.rows = [{ organization_id: "org-1", role: "owner" }]
    expect(await (await GET()).json()).toEqual({ agency: "staff" })
  })

  it("is never cached", async () => {
    expect((await GET()).headers.get("Cache-Control")).toBe("no-store")
  })
})
