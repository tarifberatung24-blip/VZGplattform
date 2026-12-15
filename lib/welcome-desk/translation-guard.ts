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
export type TranslationIdentifierGuardResult = { ok: true } | { ok: false; reason: "new_link" | "new_email" | "new_number" }

const LINK_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"'()]+/gi
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
/** Bare domains with a common TLD, e.g. `pay-now.de/login`. Checked after e-mails are removed. */
const BARE_DOMAIN_PATTERN =
  /\b(?:[a-z0-9-]+\.)+(?:de|com|net|org|eu|bg|ro|pl|ua|at|ch|info|io|co|me|app|link|ly|xyz|ru|online|site|shop)\b(?:\/[^\s<>"'()]*)?/gi
/** Phone numbers, IBANs and account numbers: six or more digits, optionally separated. */
const LONG_NUMBER_PATTERN = /\+?\d(?:[\s\-/().]?\d){5,}/g
/** An area code in parentheses, e.g. `(030) 1234`; unwrapped so `030 1234` compares equal. */
const PARENTHESISED_AREA_CODE = /\((\d{2,6})\)\s?/g
/**
 * Numeric calendar dates with a four-digit year (`12.12.2026`, `12/12/2026`, `2026-12-12`).
 * A translation may write a date in digits that the original wrote in words, so these are not
 * counted as long numbers. The look-arounds keep a longer digit run (a phone number that starts
 * like a date) from being treated as a date.
 */
const NUMERIC_DATE_PATTERN =
  /(?<![\d./-])(?:(?:0?[1-9]|[12]\d|3[01])[./](?:0?[1-9]|1[0-2])[./](?:19|20)\d{2}|(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))(?![./-]?\d)/g
/** IBANs with letters kept, so a changed country code or bank code is caught. */
const IBAN_PATTERN = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,3})?\b/g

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

/**
 * Scheme and host are case-insensitive; the path is not. Scheme and `www.` stay part of the
 * value, so `http://` for `https://` or a changed subdomain counts as a different link.
 */
function normalizeLink(raw: string): string {
  const value = trimTrailingPunctuation(raw)
  const match = /^(https?:\/\/)?([^/?#]+)(.*)$/i.exec(value)
  if (!match) return value
  const [, scheme = "", host, rest] = match
  return scheme.toLowerCase() + host.toLowerCase() + rest
}

function links(text: string): Set<string> {
  const withoutEmails = text.replace(EMAIL_PATTERN, " ")
  // Full links first; bare domains only in what is left, so `https://x.de/a` is not also read as `x.de/a`.
  const full = collect(LINK_PATTERN, withoutEmails, normalizeLink)
  const rest = withoutEmails.replace(LINK_PATTERN, " ")
  return new Set([...full, ...collect(BARE_DOMAIN_PATTERN, rest, normalizeLink)])
}

function emails(text: string): Set<string> {
  return collect(EMAIL_PATTERN, text, (value) => value.toLowerCase())
}

function longNumbers(text: string): Set<string> {
  const comparable = text.replace(PARENTHESISED_AREA_CODE, "$1 ").replace(NUMERIC_DATE_PATTERN, " ")
  return collect(LONG_NUMBER_PATTERN, comparable, (value) => value.replace(/\D/g, ""))
}

function ibans(text: string): Set<string> {
  return collect(IBAN_PATTERN, text, (value) => value.replace(/\s/g, ""))
}

function introducesNew(original: Set<string>, translated: Set<string>): boolean {
  for (const value of translated) {
    if (!original.has(value)) return true
  }
  return false
}

export function checkNoNewIdentifiers(original: string, output: string): TranslationIdentifierGuardResult {
  if (introducesNew(links(original), links(output))) return { ok: false, reason: "new_link" }
  if (introducesNew(emails(original), emails(output))) return { ok: false, reason: "new_email" }
  if (introducesNew(longNumbers(original), longNumbers(output))) return { ok: false, reason: "new_number" }
  if (introducesNew(ibans(original), ibans(output))) return { ok: false, reason: "new_number" }
  return { ok: true }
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

  const identifierCheck = checkNoNewIdentifiers(source, output)
  if (!identifierCheck.ok) return identifierCheck

  const maxLength = Math.max(source.length * MAX_LENGTH_RATIO, source.length + SHORT_MESSAGE_SLACK)
  if (output.length > maxLength) return { ok: false, reason: "length" }
  if (source.length >= MIN_LENGTH_CHECK_FROM && output.length < source.length * MIN_LENGTH_RATIO) {
    return { ok: false, reason: "length" }
  }

  return { ok: true }
}
