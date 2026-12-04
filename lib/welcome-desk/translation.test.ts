import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ generateText: vi.fn() }))
vi.mock("ai", () => ({ generateText: state.generateText }))
vi.mock("@ai-sdk/groq", () => ({ groq: () => "test-model" }))

import { translateSiteMessage } from "./translation"

describe("Welcome Desk message translation", () => {
  beforeEach(() => {
    vi.stubEnv("GROQ_API_KEY", "test-only-no-provider-request")
    state.generateText.mockReset()
  })

  it("uses the configured Groq model and the requested language direction", async () => {
    state.generateText.mockResolvedValue({ text: "Ich bin vor Ort." })
    await expect(translateSiteMessage("Вече съм на място.", "bg", "de")).resolves.toBe("Ich bin vor Ort.")
    expect(state.generateText).toHaveBeenCalledWith(expect.objectContaining({
      model: "test-model",
      prompt: "Вече съм на място.",
      maxOutputTokens: 700,
      temperature: 0,
    }))
  })

  it("returns the original when the provider is not configured or fails", async () => {
    vi.stubEnv("GROQ_API_KEY", "")
    await expect(translateSiteMessage("Bună ziua", "ro", "de")).resolves.toBe("Bună ziua")
    expect(state.generateText).not.toHaveBeenCalled()

    vi.stubEnv("GROQ_API_KEY", "test-only-no-provider-request")
    state.generateText.mockRejectedValue(new Error("provider unavailable"))
    await expect(translateSiteMessage("Guten Morgen", "de", "bg")).resolves.toBe("Guten Morgen")
  })
})
