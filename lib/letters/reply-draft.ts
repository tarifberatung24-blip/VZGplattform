/**
 * Letter reply draft — recipient suggestion and mailto fallback.
 *
 * Pure and client-safe: no provider, no database, no clock. The suggestion is a
 * starting value for an editable field, never an automatic recipient; the send
 * pipeline still requires the user to confirm the address before anything leaves.
 */

/** Provenance marker stored on a reply draft created from an explained letter. */
export const LETTER_REPLY_DRAFT_MODEL = "horizon-letter-reply"

export type SuggestLetterRecipientInput = {
  sourceText: string
  senderName?: string | null
  ownEmail?: string | null
}

// Same conservative shape as the send pipeline's recipient check: a plausible
// mailbox, with a letter-only TLD so trailing punctuation is not swallowed.
const EMAIL_PATTERN = /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}/g

function nameTokens(value: string | null | undefined): string[] {
  return (value ?? "")
    .toLowerCase()
    .split(/[^a-z0-9äöüß]+/i)
    .filter((token) => token.length >= 3)
}

/**
 * Finds the authority's e-mail address in the letter text.
 *
 * The user's own address is ignored, even when it appears first (for example in
 * the letter's addressee block). When the sender name is known, an address whose
 * mailbox or surrounding context matches the sender name wins over an unrelated
 * one; otherwise the first non-own address is returned. Returns null when the
 * letter names no usable address.
 */
export function suggestLetterRecipient(input: SuggestLetterRecipientInput): string | null {
  const text = typeof input.sourceText === "string" ? input.sourceText : ""
  const ownEmail = (input.ownEmail ?? "").trim().toLowerCase()
  const candidates: Array<{ email: string; index: number }> = []
  const seen = new Set<string>()

  for (const match of text.matchAll(EMAIL_PATTERN)) {
    const email = match[0].replace(/[.,;:]+$/, "")
    const key = email.toLowerCase()
    if (ownEmail && key === ownEmail) continue
    if (seen.has(key)) continue
    seen.add(key)
    candidates.push({ email, index: match.index ?? 0 })
  }

  if (candidates.length === 0) return null

  const tokens = nameTokens(input.senderName)
  if (tokens.length > 0) {
    const scored = candidates.map((candidate) => {
      const mailbox = candidate.email.toLowerCase()
      const context = text
        .slice(Math.max(0, candidate.index - 80), candidate.index + candidate.email.length + 80)
        .toLowerCase()
      const mailboxMatches = tokens.filter((token) => mailbox.includes(token)).length
      const contextMatches = tokens.filter((token) => context.includes(token)).length
      const labelled = /(e-?mail|mail|kontakt|antwort|schreiben sie|an:)/i.test(context) ? 1 : 0
      return { ...candidate, score: mailboxMatches * 4 + contextMatches * 2 + labelled }
    })
    scored.sort((a, b) => b.score - a.score || a.index - b.index)
    return scored[0]?.email ?? null
  }

  return candidates[0]?.email ?? null
}

/** Subject for the reply e-mail: the letter's subject, or a fallback naming the sender. */
export function replyDraftSubject(input: { subject?: string | null; senderName?: string | null }): string {
  const subject = (input.subject ?? "").trim()
  if (subject) return subject
  const sender = (input.senderName ?? "").trim()
  return sender ? `Antwort: ${sender}` : "Antwort"
}

function encodeMailtoAddress(value: string): string {
  return encodeURIComponent(value).replace(/%40/g, "@")
}

/** A mailto: link with the current recipient, subject and body prefilled. */
export function buildMailtoHref(input: {
  to?: string | null
  subject?: string | null
  body?: string | null
}): string {
  const to = (input.to ?? "").trim().replace(/[\r\n]/g, "")
  const query: string[] = []
  const subject = (input.subject ?? "").trim()
  const body = input.body ?? ""
  if (subject) query.push(`subject=${encodeURIComponent(subject)}`)
  if (body) query.push(`body=${encodeURIComponent(body)}`)
  return `mailto:${encodeMailtoAddress(to)}${query.length > 0 ? `?${query.join("&")}` : ""}`
}
