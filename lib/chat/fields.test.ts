import { describe, expect, it } from "vitest"

import { ANSWERABLE_FACT_KEYS, sanitizeFieldAnswers } from "./fields"

describe("sanitizeFieldAnswers", () => {
  it("keeps only fact keys a module requires", () => {
    expect(ANSWERABLE_FACT_KEYS.has("tax_year")).toBe(true)
    expect(sanitizeFieldAnswers({ tax_year: "2024", owner_id: "x", role: "admin" })).toEqual([{ key: "tax_year", value: "2024" }])
  })

  it("trims values and drops empty, non-string and overlong ones", () => {
    expect(sanitizeFieldAnswers({ tax_year: "  2024 " })).toEqual([{ key: "tax_year", value: "2024" }])
    expect(sanitizeFieldAnswers({ tax_year: "   " })).toEqual([])
    expect(sanitizeFieldAnswers({ tax_year: 2024 })).toEqual([])
    expect(sanitizeFieldAnswers({ tax_year: "x".repeat(201) })).toEqual([])
  })

  it("accepts nothing that is not a plain object", () => {
    for (const raw of [null, undefined, "x", 1, ["tax_year"]]) expect(sanitizeFieldAnswers(raw)).toEqual([])
  })
})
