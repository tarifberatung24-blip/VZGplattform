import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

/**
 * The launch path must not become a second engine. These tests stub the Agent
 * Runs Engine itself (which has its own suite) and assert the bridge's own
 * contract: it refuses before any run exists when no agent fits, it maps the
 * engine's refusals faithfully, and it never invents a run id.
 */

const state = vi.hoisted(() => ({
  configured: true,
  userId: "u1" as string | null,
  schemaReady: true,
  createRunResult: null as unknown,
  createRunCalls: [] as unknown[],
}))

vi.mock("@/lib/horizon/agent-runs/service", () => ({
  createAgentRunService: async () => ({
    configured: state.configured,
    userId: state.userId,
    schemaReady: state.schemaReady,
    service:
      state.userId === null
        ? null
        : {
            createRun: async (request: unknown) => {
              state.createRunCalls.push(request)
              return state.createRunResult
            },
          },
  }),
}))

import { launchOperatingAgentTask } from "./operating-launch"

beforeEach(() => {
  state.configured = true
  state.userId = "u1"
  state.schemaReady = true
  state.createRunCalls = []
  state.createRunResult = {
    data: { run: { id: "run-1", traceId: "trace-1" }, duplicate: false },
    error: null,
    code: null,
  }
})

describe("launchOperatingAgentTask", () => {
  it("creates a run through the engine for a routed request", async () => {
    const result = await launchOperatingAgentTask({ focus: "Analysiere mein Unternehmen" })
    expect(result.error).toBeNull()
    expect(result.data?.runId).toBe("run-1")
    expect(result.data?.agentId).toBe("business-consultant")
    expect(result.data?.alphaAgentId).toBe("finance-tax")
    expect(result.data?.intent).toBe("business_analysis")
    expect(state.createRunCalls).toHaveLength(1)
  })

  it("names the selected agent in the objective it hands the engine", async () => {
    await launchOperatingAgentTask({ focus: "Lies dieses PDF" })
    const request = state.createRunCalls[0] as { objective: string }
    expect(request.objective).toContain("document-intelligence")
  })

  it("refuses an agent outside the product surface without creating a run", async () => {
    const result = await launchOperatingAgentTask({ focus: "Analysiere mein Unternehmen", product: "one" })
    expect(result.code).toBe("OPERATING_AGENT_NOT_AVAILABLE_FOR_PRODUCT")
    expect(state.createRunCalls).toHaveLength(0)
  })

  it("maps the engine's case refusal faithfully", async () => {
    state.createRunResult = { data: null, error: "not found", code: "CASE_NOT_FOUND" }
    const result = await launchOperatingAgentTask({ focus: "Lies dieses PDF", caseId: "case-x" })
    expect(result.code).toBe("CASE_NOT_FOUND")
    expect(result.data).toBeNull()
  })

  it("refuses to run without a session", async () => {
    state.userId = null
    const result = await launchOperatingAgentTask({ focus: "Lies dieses PDF" })
    expect(result.code).toBe("AUTHENTICATION_REQUIRED")
  })

  it("reports the engine as unconfigured rather than fabricating a run", async () => {
    state.configured = false
    const result = await launchOperatingAgentTask({ focus: "Lies dieses PDF" })
    expect(result.code).toBe("ENGINE_NOT_CONFIGURED")
  })

  it("reports a missing agent-runs schema instead of failing obscurely", async () => {
    state.schemaReady = false
    const result = await launchOperatingAgentTask({ focus: "Lies dieses PDF" })
    expect(result.code).toBe("AGENT_RUNS_SCHEMA_NOT_READY")
  })

  it("passes the caller's idempotency key through so a repeat returns the same run", async () => {
    await launchOperatingAgentTask({ focus: "Lies dieses PDF", idempotencyKey: "key-1" })
    expect((state.createRunCalls[0] as { idempotencyKey: string }).idempotencyKey).toBe("key-1")
  })
})
