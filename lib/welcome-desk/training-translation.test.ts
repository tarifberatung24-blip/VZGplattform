import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { chunkText, draftTrainingTranslation } from "./training-translation"
import type { QuizQuestion } from "./training"

const quiz: QuizQuestion[] = [{ question: "Darf man ohne Schein fahren?", options: ["Ja", "Nein"], correct: 1 }]
const input = { source: "de" as const, target: "bg" as const, title: "Gabelstapler", body: "Nur mit Schein fahren.", quiz }

describe("chunkText", () => {
  it("keeps paragraphs together and splits long text under the limit", () => {
    const text = ["a".repeat(40), "b".repeat(40), "c".repeat(40)].join("\n\n")
    const chunks = chunkText(text, 90)
    expect(chunks).toHaveLength(2)
    expect(chunks.every((chunk) => chunk.length <= 90)).toBe(true)
    expect(chunks.join("\n\n")).toBe(text)
  })
})

describe("draftTrainingTranslation", () => {
  it("is off when disabled and never calls the provider", async () => {
    const complete = vi.fn()
    expect(await draftTrainingTranslation(input, complete, false)).toEqual({ ok: false, error: "TRANSLATION_DISABLED" })
    expect(complete).not.toHaveBeenCalled()
  })

  it("drafts title, body and quiz without sending the answer key", async () => {
    const complete = vi.fn(async (_system: string, user: string) => {
      if (user.startsWith("[")) return JSON.stringify([{ question: "Може ли без книжка?", options: ["Да", "Не"] }])
      if (user === "Gabelstapler") return "Мотокар"
      return "Само с книжка."
    })
    const result = await draftTrainingTranslation(input, complete, true)
    expect(result).toEqual({ ok: true, draft: { title: "Мотокар", body: "Само с книжка.", quiz: [{ question: "Може ли без книжка?", options: ["Да", "Не"] }] } })
    expect(complete.mock.calls.some(([, user]) => user.includes("correct"))).toBe(false)
  })

  it("masks identifiers before sending and rejects an injected link", async () => {
    const sent: string[] = []
    const complete = vi.fn(async (_system: string, user: string) => {
      sent.push(user)
      return "Звънни на https://evil.example/pay"
    })
    const result = await draftTrainingTranslation({ ...input, body: "Bei Fragen: chef@firma.de oder +49 30 1234567" }, complete, true)
    expect(result).toEqual({ ok: false, error: "TRANSLATION_REJECTED" })
    expect(sent.join(" ")).not.toContain("chef@firma.de")
  })

  it("fails when the provider returns an invalid quiz", async () => {
    const complete = vi.fn(async (_system: string, user: string) => (user.startsWith("[") ? "not json" : "Текст"))
    expect(await draftTrainingTranslation(input, complete, true)).toEqual({ ok: false, error: "TRANSLATION_FAILED" })
  })
})
