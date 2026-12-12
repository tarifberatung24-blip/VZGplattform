import { describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ insertCalls: 0 }))

vi.mock("server-only", () => ({}))
vi.mock("../supabase/auth", () => ({ getAuthenticatedUser: async () => ({ user: { id: "u1" } }) }))
vi.mock("../supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const query: Record<string, unknown> = {}
      const chain = () => query
      query.select = chain
      query.eq = chain
      query.maybeSingle = async () => ({ data: table === "cases" ? { id: "case-1", owner_id: "u1" } : null, error: null })
      query.insert = () => {
        state.insertCalls += 1
        return { select: async () => ({ data: [{ id: "f1" }], error: null }) }
      }
      return query
    },
  }),
}))

import { confirmFacts } from "./records"

describe("confirmFacts reserved Welcome Desk keys", () => {
  it.each(["welcome_desk_art9_consent", "welcome_desk_payroll_handoff"])("rejects reserved key %s from the case-owner path", async (key) => {
    state.insertCalls = 0
    const result = await confirmFacts("case-1", [{ key, value: "value" }])
    expect(result).toEqual({ error: "Reserved fact key" })
    expect(state.insertCalls).toBe(0)
  })

  it("matches reserved keys case-insensitively and rejects a mixed batch", async () => {
    state.insertCalls = 0
    const result = await confirmFacts("case-1", [
      { key: "recipient", value: "AOK" },
      { key: " Welcome_Desk_Art9_Consent ", value: "x" },
    ])
    expect(result).toEqual({ error: "Reserved fact key" })
    expect(state.insertCalls).toBe(0)
  })

  it("still stores ordinary facts", async () => {
    state.insertCalls = 0
    const result = await confirmFacts("case-1", [{ key: "recipient", value: "AOK" }])
    expect("error" in result).toBe(false)
    expect(state.insertCalls).toBe(1)
  })
})
