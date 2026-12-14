import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const state = vi.hoisted(() => ({ removed: [] as string[] }))
vi.mock("@/lib/horizon/ai-connect/provider-store", () => ({
  listRemovedProviderIds: async () => state.removed,
  listCustomProviders: async () => [],
}))

const { resolveToolCallingProvider, streamHorizonAssistant } = await import("./runtime")
const { providerMayReceiveData } = await import("./data-guard")

const KEYS = ["DEEPSEEK_API_KEY", "XAI_API_KEY", "CEREBRAS_API_KEY", "AGENT_LLM_PROVIDER", "AGENT_LLM_API_KEY", "AGENT_LLM_BASE_URL", "AGENT_LLM_MODEL", "HORIZON_AI_ROUTING_PROVIDER", "HORIZON_DEEPSEEK_MODEL", "HORIZON_XAI_MODEL", "HORIZON_CEREBRAS_MODEL", "NEXT_PUBLIC_SUPABASE_URL", "EDITOR_ADMIN_EMAILS", "HORIZON_AI_SYNTHETIC_DATA_ONLY", "GROQ_API_KEY", "HORIZON_AI_FALLBACK_PROVIDER"]

describe("resolveToolCallingProvider (router over the ai-connect registry)", () => {
  beforeEach(() => {
    state.removed = []
    vi.unstubAllEnvs()
    for (const key of KEYS) vi.stubEnv(key, "")
  })

  it("defaults to DeepSeek Flash with the env key", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "sk-deepseek-test")
    const selection = await resolveToolCallingProvider()
    expect(selection).toMatchObject({ kind: "http", keySource: "registry", target: { providerId: "deepseek", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-flash" } })
  })

  it("routes to xAI Grok and Cerebras by config", async () => {
    vi.stubEnv("XAI_API_KEY", "xai-test")
    vi.stubEnv("CEREBRAS_API_KEY", "csk-test")
    vi.stubEnv("AGENT_LLM_PROVIDER", "xai")
    expect(await resolveToolCallingProvider()).toMatchObject({ target: { providerId: "xai", baseUrl: "https://api.x.ai/v1", model: "grok-4.7" } })
    vi.stubEnv("AGENT_LLM_PROVIDER", "cerebras")
    expect(await resolveToolCallingProvider()).toMatchObject({ target: { providerId: "cerebras", baseUrl: "https://api.cerebras.ai/v1", model: "gpt-oss-120b" } })
  })

  it("follows HORIZON_AI_ROUTING_PROVIDER when it names a tool-calling provider", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "csk-test")
    vi.stubEnv("HORIZON_AI_ROUTING_PROVIDER", "cerebras")
    expect(await resolveToolCallingProvider()).toMatchObject({ target: { providerId: "cerebras" } })
  })

  it("lets AGENT_LLM_* override key, base URL and model", async () => {
    vi.stubEnv("AGENT_LLM_API_KEY", "agent-key")
    vi.stubEnv("AGENT_LLM_MODEL", "deepseek-v4-pro")
    vi.stubEnv("AGENT_LLM_BASE_URL", "https://api.deepseek.com")
    expect(await resolveToolCallingProvider()).toMatchObject({ keySource: "agent_env", target: { providerId: "deepseek", apiKey: "agent-key", model: "deepseek-v4-pro", baseUrl: "https://api.deepseek.com" } })
  })

  it("returns the mock provider for tests and local development", async () => {
    vi.stubEnv("AGENT_LLM_PROVIDER", "mock")
    expect(await resolveToolCallingProvider()).toEqual({ kind: "mock" })
  })

  it("refuses an unknown, unconfigured or removed provider", async () => {
    vi.stubEnv("AGENT_LLM_PROVIDER", "openrouter")
    await expect(resolveToolCallingProvider()).rejects.toThrow("AI_PROVIDER_NOT_CONFIGURED")
    vi.stubEnv("AGENT_LLM_PROVIDER", "deepseek")
    await expect(resolveToolCallingProvider()).rejects.toThrow("AI_PROVIDER_NOT_CONFIGURED")
    state.removed = ["deepseek"]
    vi.stubEnv("AGENT_LLM_API_KEY", "agent-key")
    await expect(resolveToolCallingProvider()).rejects.toThrow("AI_PROVIDER_REMOVED")
  })

  it("keeps real data away from DeepSeek, xAI and Cerebras unless the environment is synthetic", async () => {
    for (const id of ["deepseek", "xai", "cerebras"]) {
      expect(providerMayReceiveData(id, {})).toBe(false)
      expect(providerMayReceiveData(id, { HORIZON_AI_SYNTHETIC_DATA_ONLY: "1" })).toBe(true)
    }
    expect(providerMayReceiveData("groq", {})).toBe(true)
  })

  it("never streams real case text to DeepSeek from the live case assistant", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "sk-deepseek-test")
    vi.stubEnv("HORIZON_AI_ROUTING_PROVIDER", "deepseek")
    await expect(streamHorizonAssistant({ system: "s", messages: [{ role: "user", content: "real case text" }], signal: new AbortController().signal })).rejects.toThrow("AI_PROVIDER_SYNTHETIC_ONLY")
  })

  it("keeps groq as the live case assistant's default provider", async () => {
    // No GROQ key: the default path fails on groq, not on deepseek.
    vi.stubEnv("DEEPSEEK_API_KEY", "sk-deepseek-test")
    await expect(streamHorizonAssistant({ system: "s", messages: [], signal: new AbortController().signal })).rejects.toThrow("AI_PROVIDER_NOT_CONFIGURED")
  })

  it("rejects a plain-http base URL outside localhost", async () => {
    vi.stubEnv("AGENT_LLM_API_KEY", "agent-key")
    vi.stubEnv("AGENT_LLM_BASE_URL", "http://evil.example")
    await expect(resolveToolCallingProvider()).rejects.toThrow("AI_PROVIDER_URL_INVALID")
  })
})
