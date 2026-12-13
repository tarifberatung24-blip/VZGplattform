import { describe, expect, it } from "vitest"
import { buildSnapshotLetters, toDeadlineState, type AnalysisRow } from "./deadline-guard"
import { LETTER_EXPLANATION_KIND, LETTER_EXPLANATION_VERSION } from "./explanation"

const explanation = (overrides: Record<string, unknown> = {}) => ({
  kind: LETTER_EXPLANATION_KIND,
  version: LETTER_EXPLANATION_VERSION,
  locale: "bg",
  provider: "groq",
  readingConfidence: 0.9,
  explanation: {
    senderType: "tax_office",
    senderName: "Finanzamt Musterstadt",
    subject: "Steuerbescheid",
    meaning: "Text",
    deadline: "2026-10-20",
    deadlineEvidence: "innerhalb eines Monats",
    urgency: "medium",
    consequences: "",
    nextSteps: ["a"],
    replyDraftDe: null,
    confidence: 0.8,
    ...overrides,
  },
})
const row = (documentId: string, createdAt: string, result: unknown): AnalysisRow => ({ document_id: documentId, created_at: createdAt, result })

describe("letter deadline guard snapshot", () => {
  it("keeps the newest explanation per letter and only safe fields", () => {
    const letters = buildSnapshotLetters([
      row("d1", "2026-10-01T10:00:00Z", explanation({ deadline: "2026-10-18" })),
      row("d1", "2026-10-02T10:00:00Z", explanation()),
    ], [])
    expect(letters).toEqual([{ documentId: "d1", deadline: "2026-10-20", hasEvidence: true, confidence: 0.8, senderType: "tax_office", done: false, overrideDate: null }])
    expect(JSON.stringify(letters)).not.toContain("Finanzamt Musterstadt")
  })

  it("caps the confidence at the photo reading and marks missing evidence", () => {
    const [letter] = buildSnapshotLetters([row("d1", "2026-10-01T10:00:00Z", { ...explanation({ deadlineEvidence: " " }), readingConfidence: 0.5 })], [])
    expect(letter.confidence).toBe(0.5)
    expect(letter.hasEvidence).toBe(false)
  })

  it("skips letters without a date unless the user set one, and applies done", () => {
    const rows = [row("d1", "2026-10-01T10:00:00Z", explanation({ deadline: "" })), row("d2", "2026-10-01T10:00:00Z", explanation({ deadline: "" }))]
    const letters = buildSnapshotLetters(rows, [{ document_id: "d2", done_at: "2026-10-03T08:00:00Z", override_date: "2026-11-01" }])
    expect(letters.map((letter) => [letter.documentId, letter.overrideDate, letter.done])).toEqual([["d2", "2026-11-01", true]])
  })

  it("ignores rows that are not letter explanations", () => {
    expect(buildSnapshotLetters([row("d1", "2026-10-01T10:00:00Z", { kind: "other" })], [])).toEqual([])
  })

  it("reads a status row defensively", () => {
    expect(toDeadlineState(null)).toEqual({ done: false, overrideDate: null })
    expect(toDeadlineState({ document_id: "d", done_at: null, override_date: "2026-02-30" })).toEqual({ done: false, overrideDate: null })
  })
})
