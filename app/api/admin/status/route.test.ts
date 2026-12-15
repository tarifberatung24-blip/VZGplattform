import { afterEach, describe, expect, it, vi } from "vitest"

const dbState: { error: { code: string } | null; configured: boolean; selects: string[] } = { error: null, configured: true, selects: [] }

vi.mock("@/lib/journey/db", () => ({
  createJourneyDb: () =>
    dbState.configured
      ? {
          from: (table: string) => ({
            select: () => ({
              limit: async () => {
                dbState.selects.push(table)
                return { data: [], error: dbState.error }
              },
            }),
          }),
        }
      : null,
}))
vi.mock("@/lib/horizon/connectors/store", () => ({
  resolveSmtpConfig: async () => ({ config: { ok: false }, source: "none" }),
}))

import { GET } from "./route"

vi.mock("server-only", () => ({}))

const call = (authorization?: string) =>
  GET(new Request("https://example.test/api/admin/status", { headers: authorization ? { authorization } : {} }))

afterEach(() => {
  vi.unstubAllEnvs()
  dbState.error = null
  dbState.configured = true
  dbState.selects = []
})

describe("GET /api/admin/status", () => {
  it("is 404 while the token is not configured", async () => {
    vi.stubEnv("HORIZON_ADMIN_STATUS_TOKEN", "")
    const response = await call("Bearer anything")
    expect(response.status).toBe(404)
    expect(dbState.selects).toEqual([])
  })

  it("is 401 for a missing or wrong token and does not touch the database", async () => {
    vi.stubEnv("HORIZON_ADMIN_STATUS_TOKEN", "the-real-token-123")
    expect((await call()).status).toBe(401)
    expect((await call("Bearer nope")).status).toBe(401)
    expect(dbState.selects).toEqual([])
  })

  it("returns the report with a valid token, SELECT-only against the engine tables", async () => {
    vi.stubEnv("HORIZON_ADMIN_STATUS_TOKEN", "the-real-token-123")
    vi.stubEnv("AI_API_KEY", "sk-do-not-leak")
    vi.stubEnv("GIT_SHA", "deadbeef")
    const response = await call("Bearer the-real-token-123")
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
    const body = (await response.json()) as Record<string, any>
    expect(body.revision).toBe("deadbeef")
    expect(typeof body.buildMode).toBe("boolean")
    expect(body.env.ai.AI_API_KEY).toBe(true)
    expect(body.engine).toMatchObject({ state: "ready", migrationApplied: true })
    expect(dbState.selects.sort()).toEqual(["agent_run_events", "agent_runs", "agent_steps"])
    expect(JSON.stringify(body)).not.toContain("sk-do-not-leak")
    expect(JSON.stringify(body)).not.toContain("the-real-token-123")
  })

  it("reports missing tables when the database says the relation does not exist", async () => {
    vi.stubEnv("HORIZON_ADMIN_STATUS_TOKEN", "the-real-token-123")
    dbState.error = { code: "42P01" }
    const body = (await (await call("Bearer the-real-token-123")).json()) as Record<string, any>
    expect(body.engine).toMatchObject({ state: "missing", migrationApplied: false })
  })

  it("reports unknown without a database", async () => {
    vi.stubEnv("HORIZON_ADMIN_STATUS_TOKEN", "the-real-token-123")
    dbState.configured = false
    const body = (await (await call("Bearer the-real-token-123")).json()) as Record<string, any>
    expect(body.engine.state).toBe("unknown")
  })
})
