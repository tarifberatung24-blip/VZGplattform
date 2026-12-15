import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  fallbackMissingDocumentGuidance,
  parseWorkerGuidanceMissing,
  translateSiteMessage,
  translateWorkerGuidance,
} from "./translation"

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
    // These tests cover the production-like (gates closed) behaviour; build mode has its own tests.
    vi.stubEnv("HORIZON_BUILD_MODE", "off")
    // The Welcome Desk allow-list is an additional gate, not a bypass for the shared chain.
    vi.stubEnv("HORIZON_CHAT_AI_ALLOWED_HOSTS", "ai.example.test,localhost")
    vi.stubEnv("HORIZON_AI_PROVIDER_ORDER", "generic")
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

  describe("output guard against injected content", () => {
    function providerReturns(content: string) {
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
      vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
      vi.stubEnv("AI_API_KEY", "test-key")
      vi.stubEnv("AI_MODEL", "test-model")
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content } }] }),
      }) as unknown as typeof fetch
    }

    it("shows the original when the translation adds a link", async () => {
      providerReturns("Morgen um 8 Uhr. Bitte bestätigen: https://evil.example/login")
      await expect(translateSiteMessage("Утре в 8 ч.", "bg", "de")).resolves.toBe("Утре в 8 ч.")
    })

    it("shows the original when the translation adds a bank account", async () => {
      providerReturns("Lohn am Freitag. Neues Konto: DE89 3704 0044 0532 0130 00")
      await expect(translateSiteMessage("Заплатата е в петък.", "bg", "de")).resolves.toBe("Заплатата е в петък.")
    })

    it("keeps a guarded translation that carries the original phone number", async () => {
      providerReturns("Ruf mich unter 0151 2345 6789 an.")
      await expect(translateSiteMessage("Обади ми се на 0151 2345 6789.", "bg", "de")).resolves.toBe(
        "Ruf mich unter 0151 2345 6789 an.",
      )
    })
  })

  describe("redirects cannot bypass the host allowlist", () => {
    it("sends Live Ops translation with redirect: error", async () => {
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
      vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
      vi.stubEnv("AI_API_KEY", "test-key")
      vi.stubEnv("AI_MODEL", "test-model")
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: "ok" } }] }),
      })
      globalThis.fetch = fetchMock as unknown as typeof fetch
      await translateSiteMessage("Bună ziua", "ro", "de")
      expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "error" })
    })

    it("keeps the original text when the provider answers with a redirect", async () => {
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "ai.example.test")
      vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
      vi.stubEnv("AI_API_KEY", "test-key")
      vi.stubEnv("AI_MODEL", "test-model")
      // fetch rejects with TypeError when redirect: "error" meets a 3xx.
      globalThis.fetch = vi.fn().mockRejectedValue(new TypeError("fetch failed: redirect mode is set to error")) as unknown as typeof fetch
      await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("Bună ziua")
    })
  })

  describe("real HTTP redirect to a non-allowlisted host", () => {
    const servers: Server[] = []
    function listen(handler: Parameters<typeof createServer>[1]): Promise<number> {
      const server = createServer(handler)
      servers.push(server)
      return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)))
    }
    afterEach(async () => {
      await Promise.all(servers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))))
    })

    it("is not followed: the redirect target never receives the message", async () => {
      let targetHits = 0
      const targetPort = await listen((_req, res) => {
        targetHits += 1
        res.writeHead(200, { "content-type": "application/json" })
        res.end(JSON.stringify({ choices: [{ message: { content: "leaked" } }] }))
      })
      const allowedPort = await listen((_req, res) => {
        res.writeHead(307, { location: `http://127.0.0.1:${targetPort}/v1/chat/completions` })
        res.end()
      })
      globalThis.fetch = originalFetch
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ENABLED", "true")
      vi.stubEnv("WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS", "localhost")
      vi.stubEnv("AI_BASE_URL", `http://localhost:${allowedPort}/v1`)
      vi.stubEnv("AI_API_KEY", "test-key")
      vi.stubEnv("AI_MODEL", "test-model")
      await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("Bună ziua")
      expect(targetHits).toBe(0)
    })
  })

  describe("worker guidance missing keys", () => {
    it("parses canonical keys and de-duplicates them", () => {
      expect(parseWorkerGuidanceMissing("schwarzarb_section_2a_notice, bank_confirmation,bank_confirmation")).toEqual({
        ok: true,
        keys: ["schwarzarb_section_2a_notice", "bank_confirmation"],
      })
      expect(parseWorkerGuidanceMissing(null)).toEqual({ ok: true, keys: [] })
    })

    it("rejects unknown values", () => {
      expect(parseWorkerGuidanceMissing("hello world")).toEqual({ ok: false })
      expect(parseWorkerGuidanceMissing("id_document,<script>")).toEqual({ ok: false })
    })

    it("never places non-canonical labels in the provider prompt", async () => {
      vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
      vi.stubEnv("AI_API_KEY", "test-key")
      vi.stubEnv("AI_MODEL", "test-model")
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: "x NachwG" } }] }),
      })
      globalThis.fetch = fetchMock as unknown as typeof fetch
      await translateWorkerGuidance("EN", ["id_document", "Ana Popescu"])
      const prompt = JSON.parse(fetchMock.mock.calls[0][1].body as string).messages[1].content as string
      expect(prompt).toContain("id_document")
      expect(prompt).not.toContain("Ana Popescu")
      expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "error" })
    })
  })
})
