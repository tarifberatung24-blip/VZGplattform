import { describe, expect, it } from "vitest"
import {
  daysUntil,
  normalizeLetterExplanation,
  parseIsoDate,
  readStoredLetterExplanation,
  resolveUrgency,
  urgencyFromDays,
  LETTER_EXPLANATION_KIND,
  LETTER_EXPLANATION_VERSION,
} from "./explanation"

const valid = {
  senderType: "jobcenter",
  senderName: "Jobcenter Saarlouis",
  subject: "Fehlende Unterlagen",
  meaning: "Das Jobcenter braucht deine Lohnabrechnungen.",
  deadline: "2026-12-20",
  deadlineEvidence: "bis zum 20.12.2026",
  urgency: "low",
  consequences: "Die Leistung kann gestoppt werden.",
  nextSteps: ["Lohnabrechnungen Oktober und November suchen.", "  ", "Per Post an das Jobcenter senden."],
  replyNeeded: true,
  replyDraftDe: "Sehr geehrte Damen und Herren,\n\nanbei ...",
  confidence: 0.8,
}

describe("parseIsoDate", () => {
  it("accepts real calendar dates only", () => {
    expect(parseIsoDate("2026-12-31")).toBe("2026-12-31")
    expect(parseIsoDate("2028-02-29")).toBe("2028-02-29")
    expect(parseIsoDate("2026-02-30")).toBeNull()
    expect(parseIsoDate("31.12.2026")).toBeNull()
    expect(parseIsoDate("")).toBeNull()
    expect(parseIsoDate(null)).toBeNull()
  })
})

describe("daysUntil (UTC calendar days)", () => {
  it("counts whole days and ignores the time of day", () => {
    expect(daysUntil("2026-12-20", new Date("2026-12-11T00:00:01Z"))).toBe(9)
    expect(daysUntil("2026-12-20", new Date("2026-12-11T23:59:59Z"))).toBe(9)
    expect(daysUntil("2026-12-11", new Date("2026-12-11T23:30:00Z"))).toBe(0)
    expect(daysUntil("2026-12-10", new Date("2026-12-11T00:30:00Z"))).toBe(-1)
  })
  it("crosses month and year boundaries", () => {
    expect(daysUntil("2027-01-01", new Date("2026-12-31T22:00:00Z"))).toBe(1)
    expect(daysUntil("2027-03-01", new Date("2027-02-28T12:00:00Z"))).toBe(1)
  })
  it("returns null for an invalid date", () => {
    expect(daysUntil("bald", new Date())).toBeNull()
  })
})

describe("urgency mapping", () => {
  it("derives urgency from the days left", () => {
    expect(urgencyFromDays(null)).toBeNull()
    expect(urgencyFromDays(-3)).toBe("high")
    expect(urgencyFromDays(7)).toBe("high")
    expect(urgencyFromDays(8)).toBe("medium")
    expect(urgencyFromDays(21)).toBe("medium")
    expect(urgencyFromDays(22)).toBe("low")
  })
  it("never lowers the model's urgency, only raises it for a near deadline", () => {
    expect(resolveUrgency("low", 3)).toBe("high")
    expect(resolveUrgency("low", 14)).toBe("medium")
    expect(resolveUrgency("high", 60)).toBe("high")
    expect(resolveUrgency("medium", null)).toBe("medium")
  })
})

describe("normalizeLetterExplanation (schema)", () => {
  const today = new Date("2026-12-11T10:00:00Z")

  it("accepts a valid answer, drops empty steps and raises urgency for a near deadline", () => {
    const result = normalizeLetterExplanation(valid, today)
    expect(result).not.toBeNull()
    expect(result!.deadline).toBe("2026-12-20")
    expect(result!.urgency).toBe("medium")
    expect(result!.nextSteps).toEqual(["Lohnabrechnungen Oktober und November suchen.", "Per Post an das Jobcenter senden."])
    expect(result!.replyDraftDe).toContain("Sehr geehrte")
  })

  it("rejects unknown sender types, extra fields and missing fields", () => {
    expect(normalizeLetterExplanation({ ...valid, senderType: "alien" }, today)).toBeNull()
    expect(normalizeLetterExplanation({ ...valid, extra: 1 }, today)).toBeNull()
    const { meaning: _meaning, ...missing } = valid
    void _meaning
    expect(normalizeLetterExplanation(missing, today)).toBeNull()
    expect(normalizeLetterExplanation("not json", today)).toBeNull()
  })

  it("keeps the legal basis and options, and still accepts an answer that has neither", () => {
    const full = normalizeLetterExplanation({ ...valid, legalBasis: "§ 60 SGB I", options: ["Unterlagen senden", " ", "Fristverlängerung beantragen"] }, today)
    expect(full!.legalBasis).toBe("§ 60 SGB I")
    expect(full!.options).toEqual(["Unterlagen senden", "Fristverlängerung beantragen"])
    const old = normalizeLetterExplanation(valid, today)
    expect(old!.legalBasis).toBe("")
    expect(old!.options).toEqual([])
  })

  it("rejects an answer without meaning or without any step", () => {
    expect(normalizeLetterExplanation({ ...valid, meaning: "  " }, today)).toBeNull()
    expect(normalizeLetterExplanation({ ...valid, nextSteps: [] }, today)).toBeNull()
  })

  it("drops an invented or malformed deadline and its evidence", () => {
    const result = normalizeLetterExplanation({ ...valid, deadline: "in 2 Wochen" }, today)
    expect(result!.deadline).toBeNull()
    expect(result!.deadlineEvidence).toBe("")
    expect(result!.urgency).toBe("low")
  })

  it("keeps the reply draft even when the model says no reply is needed, and clamps confidence", () => {
    const result = normalizeLetterExplanation({ ...valid, replyNeeded: false, confidence: 7 }, today)
    expect(result!.replyDraftDe).toContain("Sehr geehrte")
    expect(result!.confidence).toBe(1)
    expect(normalizeLetterExplanation({ ...valid, replyNeeded: false, replyDraftDe: "  " }, today)!.replyDraftDe).toBeNull()
  })

  it("keeps the book of a quoted law (SGB I) and completes it from the letter text", () => {
    const text = "Mitwirkungspflicht nach § 60 SGB | und § 66 SGB |."
    const cut = normalizeLetterExplanation({ ...valid, legalBasis: "§ 60 SGB I, § 66 SGB", options: [] }, today, text)
    expect(cut!.legalBasis).toBe("§ 60 SGB I, § 66 SGB I")
    const ocr = normalizeLetterExplanation({ ...valid, legalBasis: "§ 60 SGB |, § 66 SGB l", options: [] }, today)
    expect(ocr!.legalBasis).toBe("§ 60 SGB I, § 66 SGB I")
  })

  it("limits the number and length of steps", () => {
    const result = normalizeLetterExplanation({ ...valid, nextSteps: Array.from({ length: 10 }, () => "x".repeat(500)) }, today)
    expect(result!.nextSteps).toHaveLength(6)
    expect(result!.nextSteps[0].length).toBeLessThanOrEqual(280)
  })
})

describe("readStoredLetterExplanation", () => {
  it("reads a stored explanation and ignores other analysis rows", () => {
    const explanation = normalizeLetterExplanation(valid, new Date("2026-12-11T10:00:00Z"))
    const stored = { kind: LETTER_EXPLANATION_KIND, version: LETTER_EXPLANATION_VERSION, locale: "bg", provider: "groq", explanation }
    expect(readStoredLetterExplanation(stored)?.explanation.subject).toBe("Fehlende Unterlagen")
    expect(readStoredLetterExplanation({ documentType: "Bescheid" })).toBeNull()
    expect(readStoredLetterExplanation({ ...stored, locale: "fr" })).toBeNull()
    expect(readStoredLetterExplanation(null)).toBeNull()
  })
})
