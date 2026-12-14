import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const state = vi.hoisted(() => ({
  user: { id: "user-1" } as null | { id: string },
  rateAllowed: true,
  provider: "mock" as "mock" | "none" | "deepseek",
  audits: [] as string[],
  errors: [] as string[],
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: (table: string) => {
      // The migration is not applied: every agent table is missing, so the store falls back to memory.
      const missing = { data: null, error: { code: "PGRST205", message: "Could not find the table" } }
      const chain: Record<string, unknown> = {}
      const self = () => chain
      Object.assign(chain, { select: self, eq: self, in: self, limit: async () => (table === "deadlines" ? { data: [], error: null } : missing) })
      return chain
    },
  }),
}))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => null }))
vi.mock("@/lib/office/supabase/record-audit-event", () => ({ recordAuditEvent: async (_client: unknown, event: { action: string }) => { state.audits.push(event.action); return true } }))
vi.mock("@/lib/rate-limit-durable", () => ({ checkRateLimitDurable: async () => (state.rateAllowed ? { allowed: true, remaining: 1, retryAfter: 0 } : { allowed: false, remaining: 0, retryAfter: 42 }) }))
vi.mock("@/lib/horizon/ai-connect/runtime", () => ({
  resolveToolCallingProvider: async () => {
    if (state.provider === "none") throw new Error("AI_PROVIDER_NOT_CONFIGURED")
    if (state.provider === "deepseek") return { kind: "http", keySource: "registry", target: { providerId: "deepseek", baseUrl: "https://api.deepseek.com/v1", apiKey: "k", model: "deepseek-flash" } }
    return { kind: "mock" }
  },
}))

const { POST } = await import("./route")
const { resetAgentMemoryForTests } = await import("@/lib/agent-core/store")

const post = (body: unknown) => POST(new Request("http://localhost/api/horizon/agent/chat", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }))

describe("POST /api/horizon/agent/chat", () => {
  beforeEach(() => {
    resetAgentMemoryForTests()
    state.user = { id: "user-1" }
    state.rateAllowed = true
    state.provider = "mock"
    state.audits = []
    vi.unstubAllEnvs()
    vi.stubEnv("FEATURE_AGENT_CORE", "1")
    vi.stubEnv("AGENT_BUDGET_EUR", "")
  })

  it("answers 404 while the feature flag is off", async () => {
    vi.stubEnv("FEATURE_AGENT_CORE", "")
    const response = await post({ message: "hi" })
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ code: "AGENT_CORE_DISABLED" })
  })

  it("answers 400 for bodies that are not a valid request", async () => {
    for (const body of ["null", "\"x\"", "42", "[1]", "{oops", { message: "" }, { message: "x".repeat(2001) }, { action: "drop" }, { action: "handoff" }, { action: "confirm", conversationId: "6f1c1c5e-8d0b-4c53-9a53-0d4c2c1d9a11" }, { message: "hi", conversationId: "not-a-uuid" }]) {
      const response = await post(body)
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect(response.headers.get("Cache-Control")).toBe("no-store")
    }
  })

  it("answers 401 without a session and 429 when rate limited", async () => {
    state.user = null
    expect((await post({ message: "hi" })).status).toBe(401)
    state.user = { id: "user-1" }
    state.rateAllowed = false
    const limited = await post({ message: "hi" })
    expect(limited.status).toBe(429)
    expect(limited.headers.get("Retry-After")).toBe("42")
  })

  it("runs a turn with the mock provider and reports memory persistence and cost", async () => {
    const response = await post({ message: "Колко срока имам?", locale: "bg" })
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data).toMatchObject({ status: "ok", persistence: "memory", handedOff: false, provider: "mock", toolCalls: [{ name: "count_open_deadlines", outcome: "result" }] })
    expect(data.usage.promptTokens).toBeGreaterThan(0)
    expect(data.conversationUsage.costEur).toBeGreaterThan(0)
    expect(data.budget).toMatchObject({ capEur: 10 })
    expect(state.audits).toContain("agent.action_executed")

    const again = await post({ message: "и още нещо", conversationId: data.conversationId, locale: "bg" })
    expect((await again.json()).reply).toMatch(/1 earlier in memory/)
  })

  it("answers 403 for a conversation of another user", async () => {
    const first = await (await post({ message: "hi" })).json()
    state.user = { id: "user-2" }
    expect((await post({ message: "hi", conversationId: first.conversationId })).status).toBe(403)
  })

  it("answers 503 when no provider is configured or the budget is exhausted", async () => {
    state.provider = "none"
    expect(await (await post({ message: "hi" })).json()).toEqual({ code: "AGENT_LLM_NOT_CONFIGURED" })
    state.provider = "mock"
    vi.stubEnv("AGENT_BUDGET_EUR", "0")
    const response = await post({ message: "hi" })
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe("AGENT_BUDGET_EXHAUSTED")
  })

  it("never sends real user chat to DeepSeek outside a synthetic-data environment", async () => {
    state.provider = "deepseek"
    vi.stubEnv("HORIZON_AI_SYNTHETIC_DATA_ONLY", "")
    const response = await post({ message: "hi" })
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ code: "AGENT_LLM_SYNTHETIC_ONLY" })
  })

  it("confirms a sandbox provider switch only on the user's explicit action", async () => {
    const turn = await (await post({ message: "Покажи тарифи и смени доставчика", locale: "bg" })).json()
    expect(turn.pendingActions).toHaveLength(1)
    const requestId = turn.pendingActions[0].requestId
    const confirmed = await post({ action: "confirm", conversationId: turn.conversationId, requestId })
    expect(confirmed.status).toBe(200)
    expect(await confirmed.json()).toMatchObject({ status: "submitted_sandbox", reference: expect.stringMatching(/^SANDBOX-/) })
    expect((await post({ action: "reject", conversationId: turn.conversationId, requestId })).status).toBe(409)
    expect(state.audits).toEqual(expect.arrayContaining(["agent.action_proposed", "agent.action_confirmed"]))
  })

  it("hands off to a human and then stops calling the LLM", async () => {
    const first = await (await post({ message: "hi" })).json()
    const handoff = await post({ action: "handoff", conversationId: first.conversationId })
    expect(await handoff.json()).toMatchObject({ status: "handed_off", handedOff: true })
    const after = await post({ message: "hello?", conversationId: first.conversationId })
    expect(after.status).toBe(409)
    expect((await after.json()).code).toBe("AGENT_HANDED_OFF")
  })
})
