export const DOCUMENT_KINDS = ["letter", "contract", "schufa", "invoice", "other"] as const

export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

const RULES: ReadonlyArray<{ kind: Exclude<DocumentKind, "other">; pattern: RegExp }> = [
  {
    kind: "contract",
    pattern: /(?:vertragsnummer|kündigungsfrist|kuendigungsfrist|laufzeit|vertragsbeginn|vertragsende|vertragspartner|vertragsinhaber)/i,
  },
  {
    kind: "schufa",
    pattern: /(?:schufa|datenkopie|bonität|bonitaet|negativmerkmal|score)/i,
  },
  {
    kind: "invoice",
    pattern: /(?:rechnung|rechnungsnummer|zahlungsbetrag|betrag\s+(?:ist\s+)?fällig|fälliger\s+betrag)/i,
  },
  {
    kind: "letter",
    pattern: /(?:bescheid|mahnung|aufforderung|aktenzeichen|frist|widerspruch|behörde|behoerde|mitwirkung)/i,
  },
]

/** Rule-based, deterministic document kind from already-read text. No model call. */
export function classifyDocumentText(text: string): DocumentKind {
  const value = typeof text === "string" ? text : ""
  if (!value.trim()) return "other"
  for (const rule of RULES) {
    if (rule.pattern.test(value)) return rule.kind
  }
  return "other"
}
