import { describe, expect, it, vi } from "vitest"
import {
  authorizeAdminStatus,
  buildAdminStatusReport,
  readBearerToken,
  readEngineReadiness,
  readEnvPresence,
  readGateStates,
  tokenMatches,
} from "./status-report"

vi.mock("server-only", () => ({}))

const request = (authorization?: string) => new Request("https://example.test/api/admin/status", { headers: authorization ? { authorization } : {} })

describe("admin status auth", () => {
  it("is disabled (404) when the token env is unset or blank", () => {
    expect(authorizeAdminStatus(request("Bearer abc"), {})).toEqual({ ok: false, status: 404 })
    expect(authorizeAdminStatus(request("Bearer abc"), { HORIZON_ADMIN_STATUS_TOKEN: "   " })).toEqual({ ok: false, status: 404 })
  })

  it("answers 401 for a missing, malformed or wrong token", () => {
    const env = { HORIZON_ADMIN_STATUS_TOKEN: "correct-token-value" }
    expect(authorizeAdminStatus(request(), env)).toEqual({ ok: false, status: 401 })
    expect(authorizeAdminStatus(request("correct-token-value"), env)).toEqual({ ok: false, status: 401 })
    expect(authorizeAdminStatus(request("Bearer wrong"), env)).toEqual({ ok: false, status: 401 })
    expect(authorizeAdminStatus(request("Bearer correct-token-valu"), env)).toEqual({ ok: false, status: 401 })
    expect(authorizeAdminStatus(request("Basic correct-token-value"), env)).toEqual({ ok: false, status: 401 })
  })

  it("accepts the exact bearer token", () => {
    expect(authorizeAdminStatus(request("Bearer correct-token-value"), { HORIZON_ADMIN_STATUS_TOKEN: "correct-token-value" })).toEqual({ ok: true })
  })

  it("parses bearer headers and compares tokens by content", () => {
    expect(readBearerToken("Bearer  tok")).toBe("tok")
    expect(readBearerToken("bearer tok")).toBe("tok")
    expect(readBearerToken(null)).toBeNull()
    expect(tokenMatches(null, "x")).toBe(false)
    expect(tokenMatches("x", "x")).toBe(true)
    expect(tokenMatches("xy", "x")).toBe(false)
  })
})

describe("admin status report", () => {
  it("reports presence as booleans and never echoes a value", async () => {
    const env = {
      NODE_ENV: "production",
      AI_API_KEY: "sk-very-secret-value",
      AI_BASE_URL: "https://ai.secret-host.example/v1",
      HORIZON_SMTP_PASSWORD: "smtp-secret-value",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-secret",
      GIT_SHA: "abc1234",
      HORIZON_ADMIN_STATUS_TOKEN: "admin-token-secret",
    }
    const report = await buildAdminStatusReport(env, { probe: async () => "ready" })
    expect(report.env.ai.AI_API_KEY).toBe(true)
    expect(report.env.ai.MISTRAL_API_KEY).toBe(false)
    expect(report.env.email.HORIZON_SMTP_PASSWORD).toBe(true)
    expect(report.env.supabase.SUPABASE_SERVICE_ROLE_KEY).toBe(true)
    expect(report.revision).toBe("abc1234")
    const serialized = JSON.stringify(report)
    for (const secret of ["sk-very-secret-value", "secret-host", "smtp-secret-value", "service-role-secret", "admin-token-secret"]) {
      expect(serialized).not.toContain(secret)
    }
    expect(report.env.gates).toBeDefined()
    expect(JSON.stringify(readEnvPresence({}))).not.toContain("true")
  })

  it("lists the configured chat providers in the order they are tried, ids only", async () => {
    const env = { HORIZON_BUILD_MODE: "on", MISTRAL_API_KEY: "mk-secret", GROQ_API_KEY: "gk-secret", DEEPSEEK_API_KEY: "" }
    const report = await buildAdminStatusReport(env, { probe: null })
    expect(report.ai.chain).toEqual(["groq", "mistral"])
    expect(JSON.stringify(report)).not.toContain("-secret")
    expect((await buildAdminStatusReport({ HORIZON_BUILD_MODE: "on", HORIZON_AI_PROVIDER_ORDER: "mistral,groq", MISTRAL_API_KEY: "m", GROQ_API_KEY: "g" }, { probe: null })).ai.chain).toEqual(["mistral", "groq"])
    expect((await buildAdminStatusReport({ NODE_ENV: "production" }, { probe: null })).ai.chain).toEqual([])
    expect(report.env.ai.NVIDIA_API_KEY).toBe(false)
  })

  it("reports build mode and gate states as the gates resolve them", () => {
    expect(readGateStates({ NODE_ENV: "production" }).HORIZON_CHAT_RUNS_ENABLED).toBe(false)
    expect(readGateStates({ NODE_ENV: "production", HORIZON_BUILD_MODE: "on" }).HORIZON_CHAT_RUNS_ENABLED).toBe(true)
    expect(readGateStates({ NODE_ENV: "production", HORIZON_BUILD_MODE: "on", WELCOME_DESK_TRANSLATION_ENABLED: "false" }).WELCOME_DESK_TRANSLATION_ENABLED).toBe(false)
  })

  it("flags buildMode from HORIZON_BUILD_MODE", async () => {
    expect((await buildAdminStatusReport({ NODE_ENV: "production" }, { probe: null })).buildMode).toBe(false)
    expect((await buildAdminStatusReport({ NODE_ENV: "production", HORIZON_BUILD_MODE: "on" }, { probe: null })).buildMode).toBe(true)
  })
})

describe("engine readiness", () => {
  it("is ready only when every table answers", async () => {
    const r = await readEngineReadiness(async () => "ready")
    expect(r).toMatchObject({ state: "ready", migrationApplied: true })
  })

  it("is missing when any table is absent (what the chat route reports as ENGINE_MIGRATION_NOT_APPLIED)", async () => {
    const r = await readEngineReadiness(async (table) => (table === "agent_steps" ? "missing" : "ready"))
    expect(r).toMatchObject({ state: "missing", migrationApplied: false })
    expect(r.tables.agent_steps).toBe("missing")
  })

  it("is unknown without a database or when the probe throws", async () => {
    expect(await readEngineReadiness(null)).toMatchObject({ state: "unknown", migrationApplied: null })
    const thrown = await readEngineReadiness(async () => {
      throw new Error("boom")
    })
    expect(thrown).toMatchObject({ state: "unknown", migrationApplied: null })
  })
})
