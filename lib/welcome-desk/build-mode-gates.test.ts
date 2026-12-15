import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { resolveDocumentAiConfig } from "./candidate-document-extraction"
import { welcomeDeskAiStatus } from "./ai-status"
import { resolveSiteMessageTranslationConfig } from "./translation"

vi.mock("server-only", () => ({}))

/**
 * Data-protection gates follow build mode (lib/build-mode.ts):
 * explicit flag wins, otherwise open in dev/test/preview and closed in production.
 * Provider keys and hosts are still required, so a missing one keeps the graceful fallback.
 */
function clean() {
  for (const key of [
    "AI_BASE_URL", "AI_API_KEY", "AI_MODEL", "HORIZON_OPENAI_BASE_URL", "OPENAI_BASE_URL", "OPENAI_API_KEY", "OPENAI_MODEL",
    "WELCOME_DESK_TRANSLATION_ENABLED", "WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS",
    "WELCOME_DESK_DOCUMENT_AI_ENABLED", "WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS",
    "HORIZON_BUILD_MODE", "VERCEL_ENV", "IS_PULL_REQUEST", "HORIZON_CHAT_AI_ALLOWED_HOSTS",
  ]) vi.stubEnv(key, "")
}

function provider() {
  vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
  vi.stubEnv("AI_API_KEY", "test-key")
  vi.stubEnv("AI_MODEL", "test-model")
}

beforeEach(clean)
afterEach(() => vi.unstubAllEnvs())

describe.each([
  ["site message translation", "WELCOME_DESK_TRANSLATION_ENABLED", "WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", resolveSiteMessageTranslationConfig],
  ["candidate document AI", "WELCOME_DESK_DOCUMENT_AI_ENABLED", "WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS", resolveDocumentAiConfig],
] as const)("%s gate follows build mode", (_name, flagKey, hostsKey, resolve) => {
  it("is open in test/dev (build mode default) without any flag or allow-list when a provider is configured", () => {
    provider()
    expect(resolve()).toEqual({ baseUrl: "https://ai.example.test/v1", apiKey: "test-key", model: "test-model" })
  })

  it("keeps the graceful fallback when no provider key/host is configured", () => {
    expect(resolve()).toBeNull()
  })

  it("is closed in production unless HORIZON_BUILD_MODE=on", () => {
    provider()
    vi.stubEnv("NODE_ENV", "production")
    expect(resolve()).toBeNull()
    vi.stubEnv("HORIZON_BUILD_MODE", "on")
    expect(resolve()).not.toBeNull()
  })

  it("is open on preview deployments (VERCEL_ENV=preview) even with NODE_ENV=production", () => {
    provider()
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("VERCEL_ENV", "preview")
    expect(resolve()).not.toBeNull()
  })

  it("is closed with HORIZON_BUILD_MODE=off", () => {
    provider()
    vi.stubEnv("HORIZON_BUILD_MODE", "off")
    expect(resolve()).toBeNull()
  })

  it("an explicit flag=false wins over build mode", () => {
    provider()
    vi.stubEnv("HORIZON_BUILD_MODE", "on")
    vi.stubEnv(flagKey, "false")
    expect(resolve()).toBeNull()
  })

  it("an explicit flag=true opens the gate even with build mode off (existing behaviour)", () => {
    provider()
    vi.stubEnv("HORIZON_BUILD_MODE", "off")
    vi.stubEnv(flagKey, "true")
    vi.stubEnv(hostsKey, "ai.example.test")
    // The shared provider chain enforces its own allow-list as well; both must cover the host.
    vi.stubEnv("HORIZON_CHAT_AI_ALLOWED_HOSTS", "ai.example.test")
    expect(resolve()).not.toBeNull()
  })

  it("still enforces a non-empty host allow-list in build mode", () => {
    provider()
    vi.stubEnv(hostsKey, "other.example.test")
    expect(resolve()).toBeNull()
  })

  it("still requires HTTPS for non-loopback hosts in build mode", () => {
    vi.stubEnv("AI_BASE_URL", "http://ai.example.test/v1")
    vi.stubEnv("AI_API_KEY", "test-key")
    vi.stubEnv("AI_MODEL", "test-model")
    expect(resolve()).toBeNull()
  })
})

describe("welcomeDeskAiStatus follows build mode", () => {
  it("reports enabled in build mode with a provider and no flags", () => {
    provider()
    const status = welcomeDeskAiStatus()
    expect(status.messages).toBe("enabled")
    expect(status.documentAi).toBe("enabled")
    expect(JSON.stringify(status)).not.toContain("test-key")
  })

  it("reports no_provider in build mode when no provider is configured", () => {
    const status = welcomeDeskAiStatus()
    expect(status.messages).toBe("no_provider")
    expect(status.documentAi).toBe("no_provider")
  })

  it("reports disabled in production without flags", () => {
    provider()
    vi.stubEnv("NODE_ENV", "production")
    const status = welcomeDeskAiStatus()
    expect(status.messages).toBe("disabled")
    expect(status.documentAi).toBe("disabled")
  })
})
