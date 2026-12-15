import { describe, expect, it } from "vitest"

import { chatSteps, classifyExplainResponse, mentionsLetter } from "./letter-turn"

const stored = {
  kind: "letter_explanation",
  version: 1,
  locale: "de",
  provider: "test",
  explanation: {
    senderType: "tax_office",
    senderName: "Finanzamt",
    subject: "Zahlungserinnerung",
    meaning: "Du musst zahlen.",
    deadline: "2026-12-31",
    deadlineEvidence: "bis zum 31.12.2026",
    urgency: "medium",
    consequences: "Säumniszuschlag",
    nextSteps: ["Betrag prüfen", "Überweisen", "Beleg aufheben", "Einspruch erwägen"],
    replyDraftDe: null,
    confidence: 0.9,
  },
}

describe("mentionsLetter", () => {
  it("recognises a letter or an office in Bulgarian and German", () => {
    for (const text of ["Получих писмо от Jobcenter", "Какво иска Финансамт от мен?", "Ich habe einen Bescheid bekommen", "Mahnung von Inkasso"]) {
      expect(mentionsLetter(text)).toBe(true)
    }
  })

  it("leaves other questions alone", () => {
    expect(mentionsLetter("Какви срокове имам в момента?")).toBe(false)
    expect(mentionsLetter("Мога ли да прекратя договора си?")).toBe(false)
  })
})

describe("classifyExplainResponse", () => {
  it("returns the stored explanation for a ready answer", () => {
    const outcome = classifyExplainResponse(200, { status: "ready", result: stored })
    expect(outcome.kind).toBe("ready")
  })

  it.each([
    [429, { code: "LETTER_RATE_LIMITED" }, "rate_limited"],
    [422, { code: "LETTER_TEXT_UNAVAILABLE" }, "no_text"],
    [422, { code: "LETTER_TOO_MANY_PAGES" }, "too_many_pages"],
    [503, { code: "AI_PROVIDER_NOT_CONFIGURED" }, "unavailable"],
    [403, { code: "LETTER_ACCESS_DENIED" }, "unavailable"],
  ])("maps %i %j to %s", (status, body, failure) => {
    expect(classifyExplainResponse(status, body)).toEqual({ kind: "failed", failure })
  })

  it("never shows a half answer: a ready status with a broken result is unavailable", () => {
    expect(classifyExplainResponse(200, { status: "ready", result: { kind: "letter_explanation" } })).toEqual({ kind: "failed", failure: "unavailable" })
    expect(classifyExplainResponse(200, { status: "ready" })).toEqual({ kind: "failed", failure: "unavailable" })
  })

  it.each([null, "x", 42, []])("treats a non-object body (%j) as unavailable", (body) => {
    expect(classifyExplainResponse(200, body)).toEqual({ kind: "failed", failure: "unavailable" })
  })
})

describe("chatSteps", () => {
  it("shows at most three steps, in order", () => {
    expect(chatSteps(stored.explanation.nextSteps)).toEqual(["Betrag prüfen", "Überweisen", "Beleg aufheben"])
  })

  it("drops empty steps before counting", () => {
    expect(chatSteps(["", "  ", "A", "B"])).toEqual(["A", "B"])
  })

  it("returns fewer than three when the letter has fewer", () => {
    expect(chatSteps(["Nur eins"])).toEqual(["Nur eins"])
    expect(chatSteps([])).toEqual([])
  })
})
