import { REQUIRED_FACT_KEYS } from "../horizon/case/missing-info"

/**
 * Inline "missing data" answers from the chat.
 *
 * Server-side only in practice: it imports the module registries. The chat may
 * answer only fact keys some module actually requires, so the prompt cannot be
 * used to write arbitrary facts onto a case.
 */

/** Every fact key any module may ask for. Only these can be answered from the inline prompt. */
export const ANSWERABLE_FACT_KEYS: ReadonlySet<string> = new Set(Object.values(REQUIRED_FACT_KEYS).flat())

/** Keeps only known fact keys with a short, non-empty string value. */
export function sanitizeFieldAnswers(raw: unknown): { key: string; value: string }[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return []
  const answers: { key: string; value: string }[] = []
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!ANSWERABLE_FACT_KEYS.has(key) || typeof value !== "string") continue
    const trimmed = value.trim()
    if (trimmed.length < 1 || trimmed.length > 200) continue
    answers.push({ key, value: trimmed })
  }
  return answers
}
