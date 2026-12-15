import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const generateObject = vi.fn()
vi.mock("ai", () => ({ generateObject: (...args: unknown[]) => generateObject(...args) }))
vi.mock("@ai-sdk/groq", () => ({ groq: (model: string) => ({ model }) }))

import {
  explainLetterWithAi,
  letterExplainerProvider,
  letterExplainerProviderLabel,
  MISTRAL_ENDPOINT,
} from "./explainer-ai"
import { normalizeLetterExplanation } from "./explanation"

const answer = {
  senderType: "other",
  senderName: "Test",
  subject: "Betreff",
  meaning: "Das Schreiben sagt etwas.",
  deadline: "",
  deadlineEvidence: "",
  urgency: "low",
  consequences: "Nichts passiert.",
  nextSteps: ["Lesen"],
  legalBasis: "",
  options: [],
  replyNeeded: true,
  replyDraftDe: "Sehr geehrte Damen und Herren, ...",
  confidence: 0.9,
}

const mistralReply = (content: unknown, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })

describe("letter explainer provider choice", () => {
  it("prefers Mistral, falls back to Groq only by configuration, else none", () => {
    expect(letterExplainerProvider({ MISTRAL_API_KEY: "m", GROQ_API_KEY: "g" })).toBe("mistral")
    expect(letterExplainerProvider({ GROQ_API_KEY: "g" })).toBe("groq")
    expect(letterExplainerProvider({ MISTRAL_API_KEY: "  " })).toBeNull()
    expect(letterExplainerProviderLabel({ MISTRAL_API_KEY: "m" })).toBe("mistral:mistral-small-latest")
    expect(letterExplainerProviderLabel({})).toBe("none")
  })
})

describe("explainLetterWithAi", () => {
  const original = { ...process.env }
  beforeEach(() => {
    delete process.env.MISTRAL_API_KEY
    delete process.env.GROQ_API_KEY
    generateObject.mockReset()
  })
  afterEach(() => {
    process.env = { ...original }
    vi.unstubAllGlobals()
  })

  it("throws AI_PROVIDER_NOT_CONFIGURED without any key", async () => {
    await expect(explainLetterWithAi("text", "bg")).rejects.toThrow("AI_PROVIDER_NOT_CONFIGURED")
  })

  it("calls the EU Mistral endpoint with a bearer key and returns a normalizable answer", async () => {
    process.env.MISTRAL_API_KEY = "test-key"
    const fetchMock = vi.fn().mockResolvedValue(mistralReply(JSON.stringify(answer)))
    vi.stubGlobal("fetch", fetchMock)
    const raw = await explainLetterWithAi("Sehr geehrte Damen und Herren", "bg")
    expect(normalizeLetterExplanation(raw)?.meaning).toBe("Das Schreiben sagt etwas.")
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(MISTRAL_ENDPOINT)
    expect(url).toContain("api.eu.mistral.ai")
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key")
    const body = JSON.parse(String(init.body))
    expect(body.response_format).toEqual({ type: "json_object" })
    expect(body.messages[1].content).toContain("Sehr geehrte Damen und Herren")
    expect(generateObject).not.toHaveBeenCalled()
  })

  it("never re-sends the letter to Groq when Mistral fails", async () => {
    process.env.MISTRAL_API_KEY = "test-key"
    process.env.GROQ_API_KEY = "groq-key"
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mistralReply("x", 500)))
    await expect(explainLetterWithAi("text", "bg")).rejects.toThrow("AI_FAILED_500")
    expect(generateObject).not.toHaveBeenCalled()
  })

  it("returns null for a non-JSON answer so the route shows the fallback", async () => {
    process.env.MISTRAL_API_KEY = "test-key"
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mistralReply("not json")))
    const raw = await explainLetterWithAi("text", "bg")
    expect(normalizeLetterExplanation(raw)).toBeNull()
  })

  it("writes the German draft in a second small call when the first answer has none (Groq)", async () => {
    process.env.GROQ_API_KEY = "groq-key"
    generateObject
      .mockResolvedValueOnce({ object: { ...answer, replyNeeded: false, replyDraftDe: "" } })
      .mockResolvedValueOnce({ object: { replyDraftDe: "Sehr geehrte Damen und Herren,\n\nich reiche die Unterlagen nach." } })
    const raw = (await explainLetterWithAi("text", "bg")) as Record<string, unknown>
    expect(generateObject).toHaveBeenCalledTimes(2)
    expect(raw.replyDraftDe).toContain("ich reiche die Unterlagen nach")
    expect(raw.replyNeeded).toBe(true)
    expect(normalizeLetterExplanation(raw)?.replyDraftDe).toContain("Unterlagen")
  })

  it("writes the draft with Mistral too, and a failing second call keeps the explanation", async () => {
    process.env.MISTRAL_API_KEY = "test-key"
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mistralReply(JSON.stringify({ ...answer, replyDraftDe: "  " })))
      .mockResolvedValueOnce(mistralReply(JSON.stringify({ replyDraftDe: "Guten Tag, anbei ..." })))
    vi.stubGlobal("fetch", fetchMock)
    const raw = (await explainLetterWithAi("text", "bg")) as Record<string, unknown>
    expect(raw.replyDraftDe).toBe("Guten Tag, anbei ...")
    expect(fetchMock).toHaveBeenCalledTimes(2)

    fetchMock.mockReset()
    fetchMock.mockResolvedValueOnce(mistralReply(JSON.stringify({ ...answer, replyDraftDe: "" }))).mockResolvedValueOnce(mistralReply("x", 500))
    const kept = (await explainLetterWithAi("text", "bg")) as Record<string, unknown>
    expect(kept.meaning).toBe("Das Schreiben sagt etwas.")
    expect(kept.replyDraftDe).toBe("")
  })

  it("uses Groq when only GROQ_API_KEY is set", async () => {
    process.env.GROQ_API_KEY = "groq-key"
    generateObject.mockResolvedValue({ object: answer })
    const raw = await explainLetterWithAi("text", "de")
    expect(raw).toEqual(answer)
    expect(generateObject).toHaveBeenCalledTimes(1)
  })
})
