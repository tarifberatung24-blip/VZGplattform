import { describe, expect, it } from "vitest"
import { EXTRACTED_FIELD_KEYS, extractFields, type OcrPage } from "./field-extraction"

const page = (text: string, pageNo = 1): OcrPage => ({ pageNo, text, confidence: 0.9 })

describe("extractFields", () => {
  it("returns every key, with null for fields the document does not contain", () => {
    const fields = extractFields([page("Stadtwerke Musterstadt GmbH")])
    expect(fields.map((f) => f.key)).toEqual([...EXTRACTED_FIELD_KEYS])
    for (const key of ["customerNumber", "contractNumber", "meterNumber", "maloId", "address"]) {
      const field = fields.find((f) => f.key === key)
      expect(field?.value).toBeNull()
      expect(field?.confidence).toBe(0)
      expect(field?.evidence).toBeNull()
    }
  })

  it("reads German labels with their evidence line and page", () => {
    const fields = extractFields([
      page("Kundennummer: 123456789\nVertragsnummer: DE-77/2024\nZählernummer: 1EMH0001234567\nMaLo-ID: DE0001234567890000000000000123456", 2),
    ])
    const get = (key: string) => fields.find((f) => f.key === key)
    expect(get("customerNumber")).toMatchObject({ value: "123456789", page: 2 })
    expect(get("contractNumber")).toMatchObject({ value: "DE-77/2024", page: 2 })
    expect(get("meterNumber")?.value).toBe("1EMH0001234567")
    expect(get("maloId")?.value).toBe("DE0001234567890000000000000123456")
    expect(get("customerNumber")?.evidence).toContain("Kundennummer")
  })

  it("reads Bulgarian labels", () => {
    const fields = extractFields([page("Договор № 55-2024-A\nКлиентски номер: 987654")])
    const get = (key: string) => fields.find((f) => f.key === key)
    expect(get("contractNumber")?.value).toBe("55-2024-A")
    expect(get("customerNumber")?.value).toBe("987654")
  })

  it("reads a postal address", () => {
    const fields = extractFields([page("Musterstraße 12, 10115 Berlin")])
    const address = fields.find((f) => f.key === "address")
    expect(address?.value).toBe("Musterstraße 12, 10115 Berlin")
    expect(address?.confidence).toBeGreaterThan(0)
  })

  it("never invents a value: empty OCR text yields all null", () => {
    const fields = extractFields([page(""), page("   ")])
    expect(fields.every((f) => f.value === null)).toBe(true)
  })

  it("does not confuse a contract number with a customer number", () => {
    const fields = extractFields([page("Kundennummer: 100200\nVertragsnummer: 900800")])
    expect(fields.find((f) => f.key === "customerNumber")?.value).toBe("100200")
    expect(fields.find((f) => f.key === "contractNumber")?.value).toBe("900800")
  })
})
