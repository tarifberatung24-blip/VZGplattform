import { describe, expect, it } from "vitest"
import { MAX_HIRING_CSV_BYTES, MAX_HIRING_CSV_ROWS, parseHiringCsv } from "./hiring-import"

const HEADER = "name,role,site,language,contact"

describe("parseHiringCsv", () => {
  it("parses comma-delimited rows and trims fields", () => {
    expect(parseHiringCsv(`${HEADER}\n Anna , Nurse , Berlin , ro , anna@example.test `)).toEqual({
      rows: [{ name: "Anna", role: "Nurse", site: "Berlin", language: "ro", contact: "anna@example.test" }],
      rejected: [],
    })
  })

  it("strips a BOM, accepts case-insensitive semicolon headers, and preserves quoted newlines", () => {
    const csv = `\uFEFFNAME;ROLE;SITE;LANGUAGE;CONTACT\r\n"Anna; Maria";Nurse;"Berlin\nNord";de;anna@example.test`
    expect(parseHiringCsv(csv).rows).toEqual([{
      name: "Anna; Maria",
      role: "Nurse",
      site: "Berlin\nNord",
      language: "de",
      contact: "anna@example.test",
    }])
  })

  it("handles escaped quotes in quoted fields", () => {
    expect(parseHiringCsv(`${HEADER}\n"Anna ""Anni""",Nurse,Berlin,bg,anna@example.test`).rows[0]?.name)
      .toBe('Anna "Anni"')
  })

  it("rejects duplicate contacts in the same file case-insensitively", () => {
    const result = parseHiringCsv(`${HEADER}\nAnna,Nurse,Berlin,de,anna@example.test\nAnni,Nurse,Hamburg,de,ANNA@example.test`)
    expect(result.rows).toHaveLength(1)
    expect(result.rejected).toEqual([{ row: 3, code: "DUPLICATE_CONTACT" }])
  })

  it.each(["=", "+", "-", "@"])("strips a leading %s to prevent spreadsheet formula injection", (prefix) => {
    const result = parseHiringCsv(`${HEADER}\n${prefix}Anna,${prefix}Nurse,${prefix}Berlin,de,${prefix}anna@example.test`)
    expect(result.rows).toEqual([{
      name: "Anna",
      role: "Nurse",
      site: "Berlin",
      language: "de",
      contact: "anna@example.test",
    }])
  })

  it("keeps the leading + of a plain phone number", () => {
    const result = parseHiringCsv(`${HEADER}\nAnna,Nurse,Berlin,bg,+359 88 123 4567`)
    expect(result.rows[0]?.contact).toBe("+359 88 123 4567")
  })

  it("rejects invalid headers, row shapes, values, and malformed quoting", () => {
    expect(parseHiringCsv("first,last\nAnna,Smith").rejected[0]?.code).toBe("HEADER_INVALID")
    expect(parseHiringCsv(`${HEADER}\nAnna,Nurse,Berlin,de`).rejected[0]?.code).toBe("ROW_INVALID")
    expect(parseHiringCsv(`${HEADER}\nAnna,Nurse,Berlin,en,anna@example.test`).rejected[0]?.code)
      .toBe("LANGUAGE_INVALID")
    expect(parseHiringCsv(`${HEADER}\n"Anna,Nurse,Berlin,de,anna@example.test`).rejected[0]?.code)
      .toBe("CSV_INVALID")
  })

  it("rejects files above 256 KB and more than 200 data rows", () => {
    expect(parseHiringCsv(`${HEADER}\n${"x".repeat(MAX_HIRING_CSV_BYTES)}`).rejected[0]?.code)
      .toBe("FILE_TOO_LARGE")
    const rows = Array.from({ length: MAX_HIRING_CSV_ROWS + 1 }, (_, index) =>
      `Name ${index},Nurse,Berlin,de,${index}@example.test`)
    expect(parseHiringCsv([HEADER, ...rows].join("\n"))).toEqual({
      rows: [],
      rejected: [{ row: MAX_HIRING_CSV_ROWS + 2, code: "ROW_LIMIT_EXCEEDED" }],
    })
  })
})
