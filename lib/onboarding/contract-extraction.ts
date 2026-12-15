/**
 * Deterministic contract-field extraction from already-read document text.
 *
 * Pure and model-free: every value comes from a label or a recognisable line in
 * the document. A field that is absent stays null rather than being guessed.
 */

import { extractFields } from "@/lib/scanner/field-extraction"

export type ContractExtractedData = {
  provider: string | null
  contractNumber: string | null
  customerName: string | null
  startDate: string | null
  endDate: string | null
  noticePeriod: string | null
  cancellationDeadline: string | null
}

const DATE_TOKEN = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{4})\b/

function validIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

export function parseContractDate(raw: string | null | undefined): string | null {
  if (!raw) return null
  const value = raw.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (iso) return validIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const german = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(value)
  if (german) return validIsoDate(Number(german[3]), Number(german[2]), Number(german[1]))
  return null
}

function cleanLine(line: string): string {
  return line.replace(/\s+/g, " ").trim()
}

function findLabeledValue(lines: readonly string[], label: RegExp, maxLength = 120): string | null {
  for (const line of lines) {
    const match = label.exec(line)
    if (!match) continue
    const rest = line.slice(match.index + match[0].length).replace(/^\s*[:\-–]\s*/, "").trim()
    const value = rest.replace(/[.;]+$/, "").trim()
    if (value.length > 0) return value.slice(0, maxLength)
  }
  return null
}

function findLabeledDate(lines: readonly string[], label: RegExp): string | null {
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const match = label.exec(line)
    if (!match) continue
    const after = line.slice(match.index + match[0].length)
    const sameLine = DATE_TOKEN.exec(after)
    if (sameLine) {
      const parsed = parseContractDate(sameLine[1])
      if (parsed) return parsed
    }
    const next = lines[index + 1]
    if (next) {
      const nextDate = DATE_TOKEN.exec(next)
      if (nextDate) {
        const parsed = parseContractDate(nextDate[1])
        if (parsed) return parsed
      }
    }
  }
  return null
}

const START_LABEL = /(?:Vertragsbeginn|Vertragsstart|Beginn(?:\s+des\s+Vertrags)?|Startdatum|Laufzeitbeginn|Договорът\s+започва|Начало\s+на\s+договора)/i
const END_LABEL = /(?:Vertragsende|Ende\s+der\s+Laufzeit|Laufzeitende|Enddatum|Договорът\s+изтича|Край\s+на\s+договора)/i
const DEADLINE_LABEL = /(?:Kündigung\s+bis|Kündigungstermin|Kündigungsdatum|Срок\s+за\s+прекратяване)/i
const NOTICE_LABEL = /(?:Kündigungsfrist|Срок\s+за\s+предизвестие|Предизвестие)/i
const HOLDER_LABEL = /(?:Vertragsinhaber|Vertragspartner|Kunde|Kundin|Kontoinhaber|Титуляр|Клиент|Име\s+на\s+клиент)\s*[:\-–]\s*/i
const PROVIDER_LABEL = /(?:Anbieter|Versorger|Lieferant|Grundversorger|Vertragspartner|Доставчик)\s*[:\-–]\s*/i
const COMPANY_LINE = /^([A-ZÄÖÜ][\wÄÖÜäöüß&.\- ]{2,70}\s(?:GmbH|AG|KG|SE|mbH|eG|Co\.\s*KG|Ltd\.?|Inc\.?))$/

function holderFromLine(line: string): string | null {
  const match = HOLDER_LABEL.exec(line)
  if (!match) return null
  const rest = line.slice(match.index + match[0].length).trim()
  const words = rest.match(/[\p{L}][\p{L}'’.-]*/gu) ?? []
  if (words.length < 2) return null
  return words.slice(0, 4).join(" ")
}

export function extractContractData(text: string): ContractExtractedData {
  const normalized = typeof text === "string" ? text.replace(/\r\n/g, "\n") : ""
  const lines = normalized.split(/\n+/).map(cleanLine).filter(Boolean)
  const ocrFields = extractFields([{ pageNo: 1, text: normalized, confidence: 1 }])
  const field = (key: string) => ocrFields.find((entry) => entry.key === key)?.value ?? null

  const labeledProvider = lines
    .map((line) => {
      const match = PROVIDER_LABEL.exec(line)
      if (!match) return null
      const value = line.slice(match.index + match[0].length).replace(/[.;]+$/, "").trim()
      return value.length > 0 ? value.slice(0, 120) : null
    })
    .find((value) => value !== null) ?? null
  const provider =
    field("providerName") ??
    labeledProvider ??
    lines.map((line) => COMPANY_LINE.exec(line)?.[1]?.trim() ?? null).find((value) => value !== null) ??
    null

  const heldName = lines.map(holderFromLine).find((value) => value !== null) ?? null
  const scannedName = [field("firstName"), field("lastName")].filter(Boolean).join(" ")
  const customerName = heldName ?? (scannedName.trim() ? scannedName.trim() : null)

  const noticeRaw = findLabeledValue(lines, NOTICE_LABEL, 100)
  const noticeDate = noticeRaw ? parseContractDate(DATE_TOKEN.exec(noticeRaw)?.[1]) : null
  const noticeText = noticeRaw && !noticeDate ? noticeRaw : null

  return {
    provider,
    contractNumber: field("contractNumber"),
    customerName,
    startDate: findLabeledDate(lines, START_LABEL),
    endDate: findLabeledDate(lines, END_LABEL),
    noticePeriod: noticeText,
    cancellationDeadline: findLabeledDate(lines, DEADLINE_LABEL) ?? noticeDate,
  }
}

export function hasContractData(data: ContractExtractedData): boolean {
  return Object.values(data).some((value) => typeof value === "string" && value.trim().length > 0)
}
