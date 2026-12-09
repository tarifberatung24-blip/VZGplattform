/**
 * Masks identity numbers before text leaves the platform for an AI provider
 * (audit M3). The provider only needs to see *that* an ID, IBAN or MRZ is
 * present to report compliance signals, never the number itself.
 *
 * Order matters: the most specific patterns run first so a broad rule does not
 * swallow a narrower label.
 */
const RULES: ReadonlyArray<readonly [RegExp, string]> = [
  // Machine-readable zone of passports and ID cards (any line with "<<").
  [/^.*<<.*$/gm, "[MRZ]"],
  // IBAN, with or without grouping spaces.
  [/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g, "[IBAN]"],
  // E-mail addresses.
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL]"],
  // German social-insurance number: 2 digits, 6-digit birth date, letter, 3 digits.
  [/\b\d{2}[ ]?\d{6}[ ]?[A-Z][ ]?\d{3}\b/g, "[ID_NUMBER]"],
  // Romanian ID card: two-letter series plus six digits ("RX 123456").
  [/\b[A-Z]{2}[ ]?\d{6}\b/g, "[DOC_NUMBER]"],
  // Phone numbers in international format.
  [/\+\d{1,3}(?:[ ./-]?\d{2,5}){2,5}\b/g, "[PHONE]"],
  // Long digit runs: tax ID (11), EGN (10), CNP (13), PESEL (11), BG passport (9).
  [/\b\d(?:[ -]?\d){8,15}\b/g, "[ID_NUMBER]"],
  // Document numbers mixing letters and digits (DE Personalausweis, passports, RO ID series).
  [/\b(?=[A-Z0-9]{6,12}\b)(?=(?:[A-Z]*\d){2})(?=[0-9]*[A-Z])[A-Z0-9]{6,12}\b/g, "[DOC_NUMBER]"],
]

export function redactIdentifiers(text: string): string {
  let out = text
  for (const [pattern, label] of RULES) out = out.replace(pattern, label)
  return out
}
