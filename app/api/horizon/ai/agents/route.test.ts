import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Route-level contract for the shared AI operating layer: authentication, strict
 * validation and status mapping. The composition behind it (`launchOperatingAgentTask`)
 * is stubbed here and covered by its own suite, so this file only asserts what the
 * route itself owns.
 */

const state = vi.hoisted(() => ({
  signedIn: true,
  launchResult: null as unknown,
  launchCalls: [] as unknown[],
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.signedIn ? { id: "u1" } : null } }) },
  }),
}))

vi.mock("@/lib/horizon/ai/operating-launch", () => ({
  launchOperatingAgentTask: async (input: unknown) => {
    state.launchCalls.push(input)
    return state.launchResult
  },
}))

import { GET, POST } from "./route"

const request = (body: unknown) =>
  new Request("https://test.local/api/horizon/ai/agents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })

beforeEach(() => {
  state.signedIn = true
  state.launchCalls = []
  state.launchResult = {
    data: {
      runId: "run-1",
      traceId: "trace-1",
      agentId: "document-intelligence",
      intent: "documents",
      alphaAgentId: "document-intake",
      duplicate: false,
    },
    error: null,
    code: null,
  }
})

describe("GET /api/horizon/ai/agents", () => {
  it("rejects unauthenticated requests", async () => {
    state.signedIn = false
    const response = await GET()
    expect(response.status).toBe(401)
  })

  it("returns the versioned roster with permissions and refusals", async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.version).toBe("horizon-operating-agents-v1")
    expect(body.agents).toHaveLength(7)
    expect(body.agents.every((agent: { operations: string[]; refusals: string[] }) =>
      agent.operations.length > 0 && agent.refusals.length > 0)).toBe(true)
  })
})

describe("POST /api/horizon/ai/agents", () => {
  it("rejects unauthenticated requests", async () => {
    state.signedIn = false
    const response = await POST(request({ focus: "Lies dieses PDF" }))
    expect(response.status).toBe(401)
  })

  it("rejects an invalid payload", async () => {
    const response = await POST(request({ focus: "  " }))
    expect(response.status).toBe(400)
  })

  it("rejects an unknown field", async () => {
    const response = await POST(request({ focus: "Lies dieses PDF", admin: true }))
    expect(response.status).toBe(400)
  })

  it("routes a valid request and returns 201 with the trace id", async () => {
    const response = await POST(request({ focus: "Lies dieses PDF", product: "one" }))
    expect(response.status).toBe(201)
    expect(response.headers.get("x-horizon-trace-id")).toBe("trace-1")
    const body = await response.json()
    expect(body.agentId).toBe("document-intelligence")
    expect(state.launchCalls).toHaveLength(1)
  })

  it("returns 200 for a duplicate run", async () => {
    state.launchResult = {
      data: { runId: "run-1", traceId: "trace-1", agentId: "research", intent: "research", alphaAgentId: "document-intake", duplicate: true },
      error: null,
      code: null,
    }
    const response = await POST(request({ focus: "Recherchiere die Quelle" }))
    expect(response.status).toBe(200)
  })

  it("maps a case refusal to 404 without revealing which case", async () => {
    state.launchResult = { data: null, error: "not found", code: "CASE_NOT_FOUND" }
    const response = await POST(request({ focus: "Lies dieses PDF", caseId: "11111111-1111-4111-8111-111111111111" }))
    expect(response.status).toBe(404)
  })

  it("maps an unavailable agent to 422", async () => {
    state.launchResult = { data: null, error: "no agent", code: "OPERATING_AGENT_NOT_AVAILABLE_FOR_PRODUCT" }
    const response = await POST(request({ focus: "Analysiere mein Unternehmen", product: "one" }))
    expect(response.status).toBe(422)
  })

  it("maps a missing schema to 503", async () => {
    state.launchResult = { data: null, error: "no schema", code: "AGENT_RUNS_SCHEMA_NOT_READY" }
    const response = await POST(request({ focus: "Lies dieses PDF" }))
    expect(response.status).toBe(503)
  })
})
