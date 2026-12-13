import type { SnapshotLetter } from "@/lib/notifications/rules"
import { parseIsoDate, readStoredLetterExplanation } from "./explanation"

/**
 * Letter deadline guard, data side: turns a user's stored letter explanations
 * and their "done / corrected date" rows into the letters the notification
 * rules count down to. Pure, so the rules and this mapping are tested without
 * a database. No letter text leaves this function: only the document id, the
 * date, whether the letter's wording backs it, the confidence and the sender type.
 */

export type AnalysisRow = { document_id: string; created_at: string; result: unknown }
export type DeadlineStatusRow = { document_id: string; done_at: string | null; override_date: string | null }

/** The user's actions on one letter, as the screen needs them. */
export type LetterDeadlineState = { done: boolean; overrideDate: string | null }

export function toDeadlineState(row: DeadlineStatusRow | null | undefined): LetterDeadlineState {
  return { done: Boolean(row?.done_at), overrideDate: parseIsoDate(row?.override_date ?? null) }
}

export function buildSnapshotLetters(rows: AnalysisRow[], statuses: DeadlineStatusRow[]): SnapshotLetter[] {
  const status = new Map(statuses.map((row) => [row.document_id, toDeadlineState(row)]))
  // Newest explanation per document; every language carries the same date.
  const newest = new Map<string, AnalysisRow>()
  for (const row of rows) {
    const seen = newest.get(row.document_id)
    if (!seen || Date.parse(row.created_at) > Date.parse(seen.created_at)) newest.set(row.document_id, row)
  }

  const letters: SnapshotLetter[] = []
  for (const [documentId, row] of newest) {
    const stored = readStoredLetterExplanation(row.result)
    if (!stored) continue
    const state = status.get(documentId) ?? { done: false, overrideDate: null }
    const e = stored.explanation
    if (!e.deadline && !state.overrideDate) continue
    const confidence = Math.min(
      Number.isFinite(e.confidence) ? e.confidence : 0,
      typeof stored.readingConfidence === "number" ? stored.readingConfidence : 1,
    )
    letters.push({
      documentId,
      deadline: e.deadline,
      hasEvidence: typeof e.deadlineEvidence === "string" && e.deadlineEvidence.trim().length > 0,
      confidence,
      senderType: e.senderType,
      done: state.done,
      overrideDate: state.overrideDate,
    })
  }
  return letters
}
