import { describe, expect, it } from "vitest"
import { mergeFieldPages } from "./extract-client"
import type { ExtractedField } from "./field-extraction"

const field = (key: ExtractedField["key"], value: string | null, page: number | null, confidence: number): ExtractedField => ({
  key,
  value,
  confidence,
  page,
  evidence: value ? `line for ${value}` : null,
})

describe("mergeFieldPages", () => {
  it("shifts page numbers by the page index so evidence points at the right page", () => {
    const merged = mergeFieldPages([[field("contractNumber", "A", 1, 0.8)], [field("customerNumber", "B", 1, 0.8)]])
    expect(merged.find((f) => f.key === "contractNumber")?.page).toBe(1)
    expect(merged.find((f) => f.key === "customerNumber")?.page).toBe(2)
  })

  it("keeps the highest-confidence non-null value", () => {
    const merged = mergeFieldPages([
      [field("contractNumber", "LOW", 1, 0.4)],
      [field("contractNumber", "HIGH", 1, 0.9)],
    ])
    expect(merged).toHaveLength(1)
    expect(merged[0].value).toBe("HIGH")
  })

  it("prefers a found value over a null one", () => {
    const merged = mergeFieldPages([
      [field("maloId", null, null, 0)],
      [field("maloId", "DE000", 1, 0.85)],
    ])
    expect(merged[0].value).toBe("DE000")
  })

  it("never invents: all-null pages stay null", () => {
    const merged = mergeFieldPages([[field("meterNumber", null, null, 0)], [field("meterNumber", null, null, 0)]])
    expect(merged).toHaveLength(1)
    expect(merged[0].value).toBeNull()
  })
})
