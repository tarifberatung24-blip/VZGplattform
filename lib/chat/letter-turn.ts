/**
 * Chat-first dashboard — what a letter turn shows.
 *
 * A document is never sent through the chat route: it is uploaded with
 * `/api/documents/upload` and explained with `/api/documents/explain`. This
 * module only turns that route's answer into something the chat can render, and
 * picks the three steps the chat shows (the full list stays on the letter page).
 */

import { readStoredLetterExplanation, type StoredLetterExplanation } from "@/lib/letters/explanation"

export const CHAT_STEP_LIMIT = 3

export type LetterFailure = "no_text" | "too_many_pages" | "rate_limited" | "unavailable"

export type ExplainOutcome =
  | { kind: "ready"; result: StoredLetterExplanation; suggestedRecipient: string | null }
  | { kind: "failed"; failure: LetterFailure }

/**
 * Maps the explain route's HTTP answer to an outcome. Anything that is not a
 * valid stored explanation is `unavailable`, so a half answer is never shown.
 */
export function classifyExplainResponse(status: number, body: unknown): ExplainOutcome {
  const payload = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {}
  if (status === 200 && payload.status === "ready") {
    const result = readStoredLetterExplanation(payload.result)
    if (result) return { kind: "ready", result, suggestedRecipient: typeof payload.suggestedRecipient === "string" ? payload.suggestedRecipient : null }
    return { kind: "failed", failure: "unavailable" }
  }
  if (status === 429) return { kind: "failed", failure: "rate_limited" }
  if (status === 422) {
    return { kind: "failed", failure: payload.code === "LETTER_TOO_MANY_PAGES" ? "too_many_pages" : "no_text" }
  }
  return { kind: "failed", failure: "unavailable" }
}

/**
 * True when a typed message talks about a letter or a notice from an office, so the
 * chat can point at the upload buttons right away instead of leaving the user with
 * a generic answer. Deliberately broad: a wrong hint costs one line, a missed one
 * costs the whole point of the chat.
 */
const LETTER_WORDS = [
  "писм", "известие", "уведомление", "jobcenter", "бюро по труда", "финансамт", "finanzamt", "familienkasse", "kindergeld",
  "ausländerbehörde", "auslaenderbehoerde", "чужденци", "krankenkasse", "здравна каса", "inkasso", "инкасо", "mahnung", "напомнителн",
  "bescheid", "решение от", "schreiben", "brief", "kündigung", "наемодател", "vermieter", "работодател", "arbeitgeber",
]

export function mentionsLetter(message: string): boolean {
  const text = message.toLowerCase()
  return LETTER_WORDS.some((word) => text.includes(word))
}

/** The first steps worth showing in the chat: non-empty, at most three. */
export function chatSteps(steps: readonly string[], limit: number = CHAT_STEP_LIMIT): string[] {
  return steps.map((step) => step.trim()).filter(Boolean).slice(0, limit)
}
