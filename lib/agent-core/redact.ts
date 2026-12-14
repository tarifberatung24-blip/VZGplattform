/**
 * GDPR boundaries of the Agent Core (see docs/agent-core/README.md).
 *
 * HORIZON's rule: no customer or worker personal data goes to an external LLM (the letter
 * explainer after DPA + ZDR is the only exception, and it is NOT extended here). So:
 *
 * 1. `redactForLlm`: the user's chat text is minimised before it leaves the server -
 *    e-mails, phone/account numbers, IBANs and links become placeholders.
 * 2. `sanitizeForModel`: tool results passed to the model are aggregates only - numbers,
 *    booleans and short enum tokens. Names, documents, contract text or free text are dropped
 *    at runtime even if a handler returned them by mistake.
 * 3. `checkAgentOutput`: the model's reply is checked before display; it may not introduce
 *    links, e-mails, long numbers or IBANs that the user did not write (PR #317 lesson).
 */

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"'()]+/gi
const IBAN = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,3})?\b/g
const LONG_NUMBER = /\+?\d(?:[\s\-/().]?\d){5,}/g
/** ISO and German calendar dates are not phone or account numbers. */
const DATE = /\b(?:(?:19|20)\d{2}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.(?:19|20)\d{2})\b/g

export function redactForLlm(text: string): string {
  return text
    .replace(EMAIL, "[email]")
    .replace(LINK, "[link]")
    .replace(IBAN, "[iban]")
    .replace(LONG_NUMBER, (match) => (new RegExp(DATE.source).test(match) ? match : "[number]"))
}

export type ModelSafeScalar = number | boolean | null | string
export type ModelSafeRecord = { [key: string]: ModelSafeScalar }
export type ModelSafe = { [key: string]: ModelSafeScalar | ModelSafeRecord[] }

/** Enum-like tokens only (e.g. `green`, `sbx_fix_24`); free text never passes. */
const TOKEN = /^[a-z][a-z0-9_]{0,39}$/
const KEY = /^[a-z][a-z0-9_]{0,39}$/

function safeScalar(value: unknown): ModelSafeScalar | undefined {
  if (value === null || typeof value === "boolean") return value
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined
  if (typeof value === "string" && TOKEN.test(value)) return value
  return undefined
}

function safeRecord(value: unknown): ModelSafeRecord | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined
  const out: ModelSafeRecord = {}
  for (const [key, entry] of Object.entries(value)) {
    const scalar = KEY.test(key) ? safeScalar(entry) : undefined
    if (scalar !== undefined) out[key] = scalar
  }
  return out
}

export function sanitizeForModel(value: unknown): ModelSafe {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const out: ModelSafe = {}
  for (const [key, entry] of Object.entries(value)) {
    if (!KEY.test(key)) continue
    if (Array.isArray(entry)) {
      out[key] = entry.slice(0, 20).map(safeRecord).filter((row): row is ModelSafeRecord => row !== undefined)
      continue
    }
    const scalar = safeScalar(entry)
    if (scalar !== undefined) out[key] = scalar
  }
  return out
}

export const MAX_REPLY_CHARS = 2400

export type OutputCheck = { ok: true; text: string } | { ok: false; reason: "empty" | "new_link" | "new_email" | "new_number" }

function found(pattern: RegExp, text: string): string[] {
  const source = pattern === LONG_NUMBER ? text.replace(DATE, " ") : text
  return (source.match(pattern) ?? []).map((item) => item.replace(/[\s\-/().]/g, "").toLowerCase())
}

export function checkAgentOutput(reply: string | null, userText: string): OutputCheck {
  const text = (reply ?? "").trim()
  if (!text) return { ok: false, reason: "empty" }
  const allowed = (pattern: RegExp) => new Set(found(pattern, userText))
  const introduces = (pattern: RegExp) => {
    const known = allowed(pattern)
    return found(pattern, text).some((item) => !known.has(item))
  }
  if (introduces(LINK)) return { ok: false, reason: "new_link" }
  if (introduces(EMAIL)) return { ok: false, reason: "new_email" }
  if (introduces(IBAN) || introduces(LONG_NUMBER)) return { ok: false, reason: "new_number" }
  return { ok: true, text: text.length > MAX_REPLY_CHARS ? `${text.slice(0, MAX_REPLY_CHARS - 1)}…` : text }
}
