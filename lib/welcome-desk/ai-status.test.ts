import { afterEach, describe, expect, it, vi } from "vitest"
import { welcomeDeskAiStatus } from "./ai-status"

vi.mock("server-only", () => ({}))

afterEach(() => vi.unstubAllEnvs())

function stubProvider() {
  vi.stubEnv("AI_BASE_URL", "https://api.example.eu/v1")
  vi.stubEnv("AI_API_KEY", "test-key")
  vi.stubEnv("AI_MODEL", "m")
}

describe("welcomeDeskAiStatus (audit M9)", () => {
  it("reports fallback and disabled when nothing is configured (production-like, build mode off)", () => {
    vi.stubEnv("HORIZON_BUILD_MODE", "off")
    for (const key of ["AI_BASE_URL", "AI_API_KEY", "AI_MODEL", "HORIZON_OPENAI_BASE_URL", "OPENAI_BASE_URL", "OPENAI_API_KEY", "WELCOME_DESK_TRANSLATION_ENABLED", "WELCOME_DESK_DOCUMENT_AI_ENABLED"]) vi.stubEnv(key, "")
    expect(welcomeDeskAiStatus()).toEqual({ guidance: "fallback", messages: "disabled", documentAi: "disabled", providerHost: null })
  })

  it("explains a missing provider and a host outside the allowlist", () => {
    for (const key of ["AI_BASE_URL", "AI_API_KEY", "AI_MODEL", "HORIZON_OPENAI_BASE_URL", "OPENAI_BASE_URL", "OPENAI_API_KEY"]) vi.stubEnv(key, "")
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
    expect(welcomeDeskAiStatus().messages).toBe("no_provider")
    stubProvider()
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "other.example")
    const status = welcomeDeskAiStatus()
    expect(status.messages).toBe("host_not_allowed")
    expect(status.guidance).toBe("provider")
    expect(status.providerHost).toBe("api.example.eu")
  })

  it("reports enabled when flag, provider and allowlist match, and never exposes the key", () => {
    stubProvider()
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "api.example.eu")
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ENABLED", "true")
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS", "api.example.eu")
    const status = welcomeDeskAiStatus()
    expect(status.messages).toBe("enabled")
    expect(status.documentAi).toBe("enabled")
    expect(JSON.stringify(status)).not.toContain("test-key")
  })
})
