/**
 * Deterministic field extraction from OCR text. Pure and dependency-free so it
 * can be tested directly and reused by the authenticated scan endpoint.
 *
 * Contract: a field is only reported when the document actually contains it. An
 * absent value is `value: null` with confidence 0 — never an invented string.
 * Every value carries the supporting line and its page so the customer can see
 * where it came from and correct it.
 */

export type ExtractedFieldKey =
  | "firstName"
  | "lastName"
  | "address"
  | "providerName"
  | "customerNumber"
  | "contractNumber"
  | "meterNumber"
  | "maloId"

export type ExtractedField = {
  key: ExtractedFieldKey
  value: string | null
  confidence: number
  page: number | null
  /** The OCR line the value was read from, shown as evidence. */
  evidence: string | null
}

export type OcrPage = { pageNo: number; text: string; confidence: number }

export const EXTRACTED_FIELD_KEYS: readonly ExtractedFieldKey[] = [
  "firstName",
  "lastName",
  "address",
  "providerName",
  "customerNumber",
  "contractNumber",
  "meterNumber",
  "maloId",
]

type Matcher = { key: ExtractedFieldKey; patterns: RegExp[]; confidence: number }

const LINE_SPLIT = /\r?\n+/
const WHITESPACE = /\s+/g

function cleanLine(line: string): string {
  return line.replace(WHITESPACE, " ").trim()
}

/**
 * Label-driven matchers. Each pattern captures the value after its label; the
 * patterns accept German, Bulgarian and common English label spellings because
 * the source documents come from German and Bulgarian providers.
 */
const MATCHERS: Matcher[] = [
  {
    key: "customerNumber",
    confidence: 0.8,
    patterns: [
      /(?:Kundennummer|Kunden-Nr\.?|Kd\.?-?Nr\.?|Kundenkonto|клиентски номер|номер на клиент)\s*[:\-]?\s*([A-Z0-9][\w\-/.]{2,39})/i,
    ],
  },
  {
    key: "contractNumber",
    confidence: 0.8,
    patterns: [
      /(?:Vertragsnummer|Vertrags-Nr\.?|Vertragskonto|Vertrag\s*Nr\.?|договор\s*(?:№|номер)|номер на договор)\s*[:\-]?\s*([A-Z0-9][\w\-/.]{2,39})/i,
    ],
  },
  {
    key: "meterNumber",
    confidence: 0.75,
    patterns: [
      /(?:Zählernummer|Zähler\s*Nr\.?|Zählpunktbezeichnung|електромер|номер на електромер)\s*[:\-]?\s*([A-Z0-9][\w\-/.]{3,39})/i,
    ],
  },
  {
    key: "maloId",
    confidence: 0.85,
    patterns: [/(?:MaLo(?:\s*-?\s*ID)?|Marktlokation|MaLo-ID|мало\s*ид)\s*[:\-]?\s*([A-Z0-9]{6,40})/i],
  },
  {
    key: "providerName",
    confidence: 0.6,
    patterns: [
      /(?:Energieversorger|Versorger|Lieferant|Anbieter|Grundversorger|доставчик)\s*[:\-]?\s*([A-ZÄÖÜ][\wÄÖÜäöüß&.\- ]{2,59})/,
    ],
  },
]

/** German/Bulgarian postal-address line: "Musterstraße 12, 10115 Berlin". */
const ADDRESS_LINE = /\b([A-ZÄÖÜ][\wÄÖÜäöüß.\-]+(?:straße|strasse|str\.|weg|allee|platz|gasse|ring|damm)\s+\d+[a-z]?)\b[,\s]+(\d{4,5})\s+([A-ZÄÖÜ][\wÄÖÜäöüß.\- ]{1,59})/
const NAME_LINE = /(?:Name|Inhaber|Kunde|Kundin|Name des Kunden|Име|име на клиент)\s*[:\-]?\s*([A-ZÄÖÜ][\wÄÖÜäöüß.\-]+)\s+([A-ZÄÖÜ][\wÄÖÜäöüß.\-]+)/

function findLabelField(pages: OcrPage[], matcher: Matcher): ExtractedField {
  for (const page of pages) {
    for (const raw of page.text.split(LINE_SPLIT)) {
      const line = cleanLine(raw)
      if (!line) continue
      for (const pattern of matcher.patterns) {
        const match = pattern.exec(line)
        if (match && match[1]) {
          return { key: matcher.key, value: match[1].trim(), confidence: matcher.confidence, page: page.pageNo, evidence: line }
        }
      }
    }
  }
  return { key: matcher.key, value: null, confidence: 0, page: null, evidence: null }
}

function findAddress(pages: OcrPage[]): ExtractedField {
  for (const page of pages) {
    for (const raw of page.text.split(LINE_SPLIT)) {
      const line = cleanLine(raw)
      const match = ADDRESS_LINE.exec(line)
      if (match) {
        const value = `${match[1]}, ${match[2]} ${match[3].trim()}`
        return { key: "address", value, confidence: 0.7, page: page.pageNo, evidence: line }
      }
    }
  }
  return { key: "address", value: null, confidence: 0, page: null, evidence: null }
}

function findName(pages: OcrPage[]): { first: ExtractedField; last: ExtractedField } {
  for (const page of pages) {
    for (const raw of page.text.split(LINE_SPLIT)) {
      const line = cleanLine(raw)
      const match = NAME_LINE.exec(line)
      if (match) {
        return {
          first: { key: "firstName", value: match[1].trim(), confidence: 0.6, page: page.pageNo, evidence: line },
          last: { key: "lastName", value: match[2].trim(), confidence: 0.6, page: page.pageNo, evidence: line },
        }
      }
    }
  }
  const empty = (key: ExtractedFieldKey): ExtractedField => ({ key, value: null, confidence: 0, page: null, evidence: null })
  return { first: empty("firstName"), last: empty("lastName") }
}

/**
 * Extracts every field from the OCR pages. Order in the result follows
 * `EXTRACTED_FIELD_KEYS`. Fields absent from the document come back as
 * `value: null` so the caller never shows an invented value.
 */
export function extractFields(pages: OcrPage[]): ExtractedField[] {
  const usable = pages.filter((page) => page.text.trim().length > 0)
  const name = findName(usable)
  const byKey: Record<ExtractedFieldKey, ExtractedField> = {
    firstName: name.first,
    lastName: name.last,
    address: findAddress(usable),
    providerName: findLabelField(usable, MATCHERS[4]),
    customerNumber: findLabelField(usable, MATCHERS[0]),
    contractNumber: findLabelField(usable, MATCHERS[1]),
    meterNumber: findLabelField(usable, MATCHERS[2]),
    maloId: findLabelField(usable, MATCHERS[3]),
  }
  return EXTRACTED_FIELD_KEYS.map((key) => byKey[key])
}
