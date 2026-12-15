import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * The chat route owns authentication, validation, rate limiting and the error
 * mapping. `createAgentRunService` is the session boundary and is mocked; the
 * turn logic behind it is covered in `lib/chat/turn.test.ts` and the engine in
 * `lib/horizon/agent-runs/*.test.ts`.
 */

const state = vi.hoisted(() => ({
  signedIn: true,
  userId: "owner-1",
  schemaReady: true,
  service: {
    cases: { createCase: vi.fn(), addMessage: vi.fn(), getMine: vi.fn(), addFacts: vi.fn(), getMissingInformation: vi.fn() },
    createRun: vi.fn(),
  },
}))

vi.mock("@/lib/horizon/agent-runs", () => ({
  createAgentRunService: async () => ({
    service: state.signedIn ? state.service : null,
    userId: state.signedIn ? state.userId : null,
    configured: true,
    schemaReady: state.signedIn ? state.schemaReady : false,
  }),
}))

const autoApprove = vi.hoisted(() => vi.fn())
vi.mock("@/lib/horizon/agent-runs/auto-approve", () => ({ autoApproveInformationalRun: autoApprove }))

import { POST } from "./route"

const CASE_ID = "22222222-2222-4222-8222-222222222222"
const run = { id: "11111111-1111-4111-8111-111111111111", status: "awaiting_approval", traceId: "44444444-4444-4444-8444-444444444444", ownerId: "owner-1", objective: "secret objective" }

const post = (body: unknown) => POST(new Request("http://localhost/api/horizon/chat", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }))

beforeEach(() => {
  state.signedIn = true
  state.userId = "owner-1"
  state.schemaReady = true
  state.service.cases.createCase.mockReset().mockResolvedValue({ data: { id: CASE_ID }, error: null })
  state.service.cases.addMessage.mockReset().mockResolvedValue({ data: { id: "m-1" }, error: null })
  state.service.cases.getMine.mockReset().mockResolvedValue({ data: { id: CASE_ID }, error: null })
  state.service.cases.addFacts.mockReset().mockResolvedValue({ data: [], error: null })
  state.service.cases.getMissingInformation.mockReset().mockResolvedValue({ data: { missingFactKeys: [] }, error: null })
  state.service.createRun.mockReset().mockResolvedValue({ data: { run, duplicate: false }, error: null })
  autoApprove.mockReset().mockResolvedValue(null)
})

describe("POST /api/horizon/chat", () => {
  it("requires authentication and touches nothing without a session", async () => {
    state.signedIn = false
    const response = await post({ message: "Hallo" })
    expect(response.status).toBe(401)
    expect(state.service.cases.createCase).not.toHaveBeenCalled()
    expect(state.service.createRun).not.toHaveBeenCalled()
  })

  it("is closed by the data-protection gate and touches nothing", async () => {
    vi.stubEnv("HORIZON_CHAT_RUNS_ENABLED", "off")
    try {
      const response = await post({ message: "Hallo" })
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ code: "CHAT_RUNS_DISABLED" })
      expect(state.service.cases.createCase).not.toHaveBeenCalled()
      expect(state.service.createRun).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("follows build mode when the flag is unset, and opens when the flag is on", async () => {
    vi.stubEnv("HORIZON_BUILD_MODE", "off")
    try {
      expect((await post({ message: "Hallo" })).status).toBe(403)
      vi.stubEnv("HORIZON_CHAT_RUNS_ENABLED", "on")
      expect((await post({ message: "Hallo" })).status).toBe(201)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("reports a missing engine migration as 503 instead of failing", async () => {
    state.schemaReady = false
    const response = await post({ message: "Hallo" })
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ code: "ENGINE_MIGRATION_NOT_APPLIED" })
  })

  it.each([["null"], ['"text"'], ["42"], ["[]"], ["{}"], ["not json"], [JSON.stringify({ message: "" })], [JSON.stringify({ message: "x", ownerId: "o" })], [JSON.stringify({ message: "x", caseId: "nope" })]])(
    "answers 400 for the body %s",
    async (body) => {
      const response = await post(body)
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ code: "INVALID_CHAT_REQUEST" })
      expect(state.service.createRun).not.toHaveBeenCalled()
    },
  )

  it("creates a run behind the engine and returns only what the screen needs", async () => {
    const response = await post({ message: "Welche Fristen habe ich?", locale: "de" })
    expect(response.status).toBe(201)
    expect(response.headers.get("Cache-Control")).toBe("no-store")
    const body = await response.json()
    expect(body).toEqual({
      status: "run",
      caseId: CASE_ID,
      run: { id: run.id, status: "awaiting_approval", traceId: run.traceId },
      autoApproved: false,
      duplicate: false,
      messageFiled: true,
    })
    // The objective and owner never leave the server in this response.
    expect(JSON.stringify(body)).not.toContain("secret objective")
    expect(JSON.stringify(body)).not.toContain("owner-1")
  })

  it("approves and answers a plain question on the spot, and returns the finished run", async () => {
    autoApprove.mockResolvedValue({ ...run, status: "completed" })
    const response = await post({ message: "Какво става, ако не изпратя документите навреме?", caseId: CASE_ID })
    expect(autoApprove).toHaveBeenCalledOnce()
    expect(autoApprove.mock.calls[0][1]).toBe("owner-1")
    const body = await response.json()
    expect(body.run).toEqual({ id: run.id, status: "completed", traceId: run.traceId })
    expect(body.autoApproved).toBe(true)
  })

  it("keeps the run waiting for the button when the shortcut does not apply, and never re-answers a repeated send", async () => {
    const waiting = await (await post({ message: "Изпрати писмото", caseId: CASE_ID })).json()
    expect(waiting.run.status).toBe("awaiting_approval")
    expect(waiting.autoApproved).toBe(false)
    autoApprove.mockReset().mockResolvedValue({ ...run, status: "completed" })
    state.service.createRun.mockResolvedValue({ data: { run, duplicate: true }, error: null })
    await post({ message: "x", caseId: CASE_ID })
    expect(autoApprove).not.toHaveBeenCalled()
  })

  it("answers 200 for a repeated send of the same turn", async () => {
    state.service.createRun.mockResolvedValue({ data: { run, duplicate: true }, error: null })
    const response = await post({ message: "x", caseId: CASE_ID })
    expect(response.status).toBe(200)
    expect((await response.json()).duplicate).toBe(true)
  })

  it("asks for missing data with 200 and creates no run", async () => {
    state.service.cases.getMissingInformation.mockResolvedValue({ data: { missingFactKeys: ["tax_year"] }, error: null })
    const response = await post({ message: "Steuer", caseId: CASE_ID })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "missing_fields", caseId: CASE_ID, fields: [{ key: "tax_year" }] })
    expect(state.service.createRun).not.toHaveBeenCalled()
  })

  it("answers 502 when the answers cannot be stored", async () => {
    state.service.cases.addFacts.mockResolvedValue({ data: null, error: "rls" })
    const response = await post({ message: "x", caseId: CASE_ID, fields: { tax_year: "2024" } })
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ code: "FIELDS_NOT_SAVED" })
  })

  it("answers 404 for a case that is not the caller's, exactly like a missing one", async () => {
    state.service.cases.getMine.mockResolvedValue({ data: null, error: "x" })
    const response = await post({ message: "x", caseId: CASE_ID })
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ code: "CASE_NOT_FOUND" })
  })

  it("answers a retryable 503 that keeps the conversation when the engine is unavailable", async () => {
    state.service.createRun.mockResolvedValue({ data: null, error: "boom", code: "42501" })
    const errors = vi.spyOn(console, "error").mockImplementation(() => {})
    const response = await post({ message: "x" })
    expect(response.status).toBe(503)
    expect(response.headers.get("Retry-After")).toBe("30")
    const body = await response.json()
    expect(body.code).toBe("RUN_UNAVAILABLE")
    expect(typeof body.caseId).toBe("string")
    expect(errors).toHaveBeenCalledWith("[horizon/chat] run_unavailable", { engineCode: "42501" })
    errors.mockRestore()
  })

  it("rate limits one user's burst with Retry-After", async () => {
    state.userId = "owner-burst" // its own bucket, so the other tests cannot use up the budget
    let last: Response | null = null
    for (let i = 0; i < 25; i += 1) last = await post({ message: `Nachricht ${i}` })
    expect(last?.status).toBe(429)
    expect(last?.headers.get("Retry-After")).toBeTruthy()
    expect((await last!.json()).code).toBe("RATE_LIMITED")
  })
})
