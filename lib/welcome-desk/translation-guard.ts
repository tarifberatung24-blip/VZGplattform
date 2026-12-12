/**
 * Output guard for machine-translated Welcome Desk messages.
 *
 * The system prompt already tells the provider to treat the message as data,
 * but a prompt is not a control: an employer or worker message can still steer
 * the model (OWASP LLM01 prompt injection), and the model can still invent
 * content (LLM09). The worker reads the translation, not the original, so an
 * injected link, e-mail address, phone number or bank account in the output is
 * a phishing channel inside a trusted product.
 *
 * This check runs on the model output only. It never sends, logs or stores the
 * message. When it fails, the caller shows the original text instead, which is
 * the same safe fallback used when no provider is configured.
 */

export type TranslationGuardReason = "empty" | "new_link" | "new_email" | "new_number" | "length"

export type TranslationGuardResult = { ok: true } | { ok: false; reason: TranslationGuardReason }

const LINK_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"'()]+/gi
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
/** Bare domains with a common TLD, e.g. `pay-now.de/login`. Checked after e-mails are removed. */
const BARE_DOMAIN_PATTERN =
  /\b(?:[a-z0-9-]+\.)+(?:de|com|net|org|eu|bg|ro|pl|ua|at|ch|info|io|co|me|app|link|ly|xyz|ru|online|site|shop)\b(?:\/[^\s<>"'()]*)?/gi
/** Phone numbers, IBANs and account numbers: six or more digits, optionally separated. */
const LONG_NUMBER_PATTERN = /\+?\d(?:[\s\-/().]?\d){5,}/g

/** A short message may legitimately grow (e.g. "Да" → "Ja, einverstanden"). */
const SHORT_MESSAGE_SLACK = 40
const MAX_LENGTH_RATIO = 3
const MIN_LENGTH_RATIO = 0.3
/** Below this length the lower bound is not meaningful ("Ok" ↔ "Добре"). */
const MIN_LENGTH_CHECK_FROM = 40

function trimTrailingPunctuation(value: string): string {
  return value.replace(/[.,;:!?]+$/, "")
}

function collect(pattern: RegExp, text: string, normalize: (value: string) => string): Set<string> {
  return new Set((text.match(pattern) ?? []).map(normalize).filter(Boolean))
}

function links(text: string): Set<string> {
  const withoutEmails = text.replace(EMAIL_PATTERN, " ")
  const normalize = (value: string) => trimTrailingPunctuation(value.toLowerCase()).replace(/^https?:\/\//, "").replace(/^www\./, "")
  return new Set([...collect(LINK_PATTERN, withoutEmails, normalize), ...collect(BARE_DOMAIN_PATTERN, withoutEmails, normalize)])
}

function emails(text: string): Set<string> {
  return collect(EMAIL_PATTERN, text, (value) => value.toLowerCase())
}

function longNumbers(text: string): Set<string> {
  return collect(LONG_NUMBER_PATTERN, text, (value) => value.replace(/\D/g, ""))
}

function introducesNew(original: Set<string>, translated: Set<string>): boolean {
  for (const value of translated) {
    if (!original.has(value)) return true
  }
  return false
}

/**
 * Decide whether a model translation may be shown in place of the original.
 * Contact details and numbers must be carried over, never introduced; the
 * length must stay in proportion to the source.
 */
export function checkTranslationOutput(original: string, translated: string): TranslationGuardResult {
  const source = original.trim()
  const output = translated.trim()
  if (!output) return { ok: false, reason: "empty" }

  if (introducesNew(links(source), links(output))) return { ok: false, reason: "new_link" }
  if (introducesNew(emails(source), emails(output))) return { ok: false, reason: "new_email" }
  if (introducesNew(longNumbers(source), longNumbers(output))) return { ok: false, reason: "new_number" }

  const maxLength = Math.max(source.length * MAX_LENGTH_RATIO, source.length + SHORT_MESSAGE_SLACK)
  if (output.length > maxLength) return { ok: false, reason: "length" }
  if (source.length >= MIN_LENGTH_CHECK_FROM && output.length < source.length * MIN_LENGTH_RATIO) {
    return { ok: false, reason: "length" }
  }

  return { ok: true }
}
