import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fallbackMissingDocumentGuidance, translateSiteMessage, translateWorkerGuidance } from "./translation"

describe("Welcome Desk translation (provider-agnostic)", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.stubEnv("AI_BASE_URL", "")
    vi.stubEnv("AI_API_KEY", "")
    vi.stubEnv("AI_MODEL", "")
    vi.stubEnv("HORIZON_OPENAI_BASE_URL", "")
    vi.stubEnv("OPENAI_BASE_URL", "")
    vi.stubEnv("OPENAI_API_KEY", "")
    vi.stubEnv("OPENAI_MODEL", "")
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "")
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "")
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("returns the original message when no canonical provider is configured", async () => {
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("Bună ziua")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("uses canonical AI_BASE_URL/AI_API_KEY/AI_MODEL when configured and allowed", async () => {
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
    vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
    vi.stubEnv("AI_API_KEY", "test-key")
    vi.stubEnv("AI_MODEL", "test-model")
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "Ich bin vor Ort." } }] }),
    }) as unknown as typeof fetch

    await expect(translateSiteMessage("Вече съм на място.", "bg", "de")).resolves.toBe("Ich bin vor Ort.")
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://ai.example.test/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ authorization: "Bearer test-key" }),
      }),
    )
    const body = JSON.parse((globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string)
    expect(body.model).toBe("test-model")
  })

  it("falls back gracefully when provider request fails", async () => {
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
    vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
    vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
    vi.stubEnv("AI_API_KEY", "test-key")
    vi.stubEnv("AI_MODEL", "test-model")
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("provider unavailable")) as unknown as typeof fetch
    await expect(translateSiteMessage("Guten Morgen", "de", "bg")).resolves.toBe("Guten Morgen")
  })

  it("returns deterministic worker guidance with canonical German legal notice", async () => {
    const text = fallbackMissingDocumentGuidance("BG")
    expect(text).toContain("NachwG § 2(1)")
    expect(text).toContain("SchwarzArbG § 2a")
    expect(text).toContain("Rechtlicher Hinweis (DE, maßgeblich)")
  })

  it("translateWorkerGuidance falls back deterministically without provider", async () => {
    const result = await translateWorkerGuidance("RO", ["nachwg_section_2_1_contract"])
    expect(result.source).toBe("fallback")
    expect(result.language).toBe("RO")
    expect(result.text).toContain("NachwG § 2(1)")
    expect(result.text).toContain("nachwg_section_2_1_contract")
  })

  describe("personal-data forwarding gate for Live Ops messages", () => {
    function configureProvider(baseUrl = "https://ai.example.test/v1") {
      vi.stubEnv("AI_BASE_URL", baseUrl)
      vi.stubEnv("AI_API_KEY", "test-key")
      vi.stubEnv("AI_MODEL", "test-model")
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: "übersetzt" } }] }),
      })
      globalThis.fetch = fetchMock as unknown as typeof fetch
      return fetchMock
    }

    it("does not forward a message when translation is not explicitly enabled", async () => {
      const fetchMock = configureProvider()
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
      await expect(translateSiteMessage("Вече съм на място.", "bg", "de")).resolves.toBe("Вече съм на място.")
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it("does not forward a message to a host outside the allowlist", async () => {
      const fetchMock = configureProvider("https://api.other.test/v1")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
      await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("Bună ziua")
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it("does not forward a message to the legacy OpenAI-compatible env without the gate", async () => {
      vi.stubEnv("OPENAI_BASE_URL", "https://api.openai.com/v1")
      vi.stubEnv("OPENAI_API_KEY", "test-key")
      const fetchMock = vi.fn()
      globalThis.fetch = fetchMock as unknown as typeof fetch
      await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("Bună ziua")
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it("rejects plain HTTP for a non-loopback host even when allowlisted", async () => {
      const fetchMock = configureProvider("http://ai.example.test/v1")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
      await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("Bună ziua")
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it("allows plain HTTP only for an allowlisted loopback host", async () => {
      const fetchMock = configureProvider("http://localhost:11434/v1")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "localhost")
      await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("übersetzt")
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })
})
