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

  it("uses canonical AI_BASE_URL/AI_API_KEY/AI_MODEL when configured", async () => {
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
})
