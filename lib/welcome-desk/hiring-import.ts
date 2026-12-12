export const MAX_HIRING_CSV_BYTES = 256 * 1024
export const MAX_HIRING_CSV_ROWS = 200

export type HiringImportRow = {
  name: string
  role: string
  site: string
  language: "bg" | "ro" | "de"
  contact: string
}

export type HiringImportRejectionCode =
  | "FILE_TOO_LARGE"
  | "CSV_INVALID"
  | "HEADER_INVALID"
  | "ROW_LIMIT_EXCEEDED"
  | "ROW_INVALID"
  | "NAME_INVALID"
  | "ROLE_INVALID"
  | "SITE_INVALID"
  | "LANGUAGE_INVALID"
  | "CONTACT_INVALID"
  | "DUPLICATE_CONTACT"

export type HiringImportResult = {
  rows: HiringImportRow[]
  rejected: { row: number; code: HiringImportRejectionCode }[]
}

const REQUIRED_HEADERS = ["name", "role", "site", "language", "contact"] as const

function firstRecordDelimiter(value: string): "," | ";" {
  let commas = 0
  let semicolons = 0
  let quoted = false
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]
    if (character === '"') {
      if (quoted && value[index + 1] === '"') {
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (!quoted && (character === "\n" || character === "\r")) {
      break
    } else if (!quoted && character === ",") {
      commas += 1
    } else if (!quoted && character === ";") {
      semicolons += 1
    }
  }
  return semicolons > commas ? ";" : ","
}

function parseRecords(source: string, delimiter: "," | ";"): string[][] | null {
  const records: string[][] = []
  let record: string[] = []
  let field = ""
  let quoted = false
  let afterQuote = false

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
          afterQuote = true
        }
      } else {
        field += character
      }
      continue
    }

    if (afterQuote && character !== delimiter && character !== "\n" && character !== "\r") {
      if (character !== " " && character !== "\t") return null
      continue
    }

    if (character === delimiter) {
      record.push(field)
      field = ""
      afterQuote = false
    } else if (character === "\n" || character === "\r") {
      record.push(field)
      if (record.some((value) => value.trim() !== "")) records.push(record)
      record = []
      field = ""
      afterQuote = false
      if (character === "\r" && source[index + 1] === "\n") index += 1
    } else if (character === '"' && field.length === 0) {
      quoted = true
    } else if (character === '"') {
      return null
    } else {
      field += character
    }
  }

  if (quoted) return null
  record.push(field)
  if (record.some((value) => value.trim() !== "")) records.push(record)
  return records
}

// A plain phone number such as "+359 88 123 4567" is not a spreadsheet formula, keep its "+".
const PHONE_NUMBER = /^\+\d[\d\s().-]{5,}$/

function safeCell(value: string): string {
  const trimmed = value.trim()
  if (PHONE_NUMBER.test(trimmed)) return trimmed
  return /^[=+\-@]/.test(trimmed) ? trimmed.slice(1).trim() : trimmed
}

function isLanguage(value: string): value is HiringImportRow["language"] {
  return value === "bg" || value === "ro" || value === "de"
}

export function parseHiringCsv(source: string): HiringImportResult {
  if (new TextEncoder().encode(source).byteLength > MAX_HIRING_CSV_BYTES) {
    return { rows: [], rejected: [{ row: 1, code: "FILE_TOO_LARGE" }] }
  }

  const content = source.startsWith("\uFEFF") ? source.slice(1) : source
  const records = parseRecords(content, firstRecordDelimiter(content))
  if (!records) return { rows: [], rejected: [{ row: 1, code: "CSV_INVALID" }] }
  if (records.length === 0) return { rows: [], rejected: [{ row: 1, code: "HEADER_INVALID" }] }
  if (records.length - 1 > MAX_HIRING_CSV_ROWS) {
    return { rows: [], rejected: [{ row: MAX_HIRING_CSV_ROWS + 2, code: "ROW_LIMIT_EXCEEDED" }] }
  }

  const headers = records[0]!.map((header) => header.trim().toLowerCase())
  const positions = new Map<string, number>()
  for (const header of REQUIRED_HEADERS) {
    const indexes = headers.flatMap((value, index) => value === header ? [index] : [])
    if (indexes.length !== 1) return { rows: [], rejected: [{ row: 1, code: "HEADER_INVALID" }] }
    positions.set(header, indexes[0]!)
  }

  const rows: HiringImportRow[] = []
  const rejected: HiringImportResult["rejected"] = []
  const contacts = new Set<string>()
  for (const [index, record] of records.slice(1).entries()) {
    const rowNumber = index + 2
    if (record.length !== headers.length) {
      rejected.push({ row: rowNumber, code: "ROW_INVALID" })
      continue
    }

    const get = (header: (typeof REQUIRED_HEADERS)[number]) => safeCell(record[positions.get(header)!] ?? "")
    const name = get("name")
    const role = get("role")
    const site = get("site")
    const language = get("language")
    const contact = get("contact")

    if (!name || name.length > 200) {
      rejected.push({ row: rowNumber, code: "NAME_INVALID" })
    } else if (!role || role.length > 200) {
      rejected.push({ row: rowNumber, code: "ROLE_INVALID" })
    } else if (!site || site.length > 200) {
      rejected.push({ row: rowNumber, code: "SITE_INVALID" })
    } else if (!isLanguage(language)) {
      rejected.push({ row: rowNumber, code: "LANGUAGE_INVALID" })
    } else if (!contact || contact.length > 320) {
      rejected.push({ row: rowNumber, code: "CONTACT_INVALID" })
    } else {
      const contactKey = contact.toLowerCase()
      if (contacts.has(contactKey)) {
        rejected.push({ row: rowNumber, code: "DUPLICATE_CONTACT" })
      } else {
        contacts.add(contactKey)
        rows.push({ name, role, site, language, contact })
      }
    }
  }

  return { rows, rejected }
}
