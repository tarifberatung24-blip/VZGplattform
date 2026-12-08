import { describe, expect, it } from "vitest"
import { normalizeOrganizationName, organizationCopy } from "./organization-copy"

describe("create-organization copy and validation", () => {
  it("has complete, non-empty BG, DE and RO copy", () => {
    const flatten = (value: unknown): string[] =>
      typeof value === "string" ? [value] : Object.values(value as Record<string, unknown>).flatMap(flatten)
    const keys = Object.keys(organizationCopy.de).sort()
    for (const lang of ["bg", "de", "ro"] as const) {
      expect(Object.keys(organizationCopy[lang]).sort()).toEqual(keys)
      for (const text of flatten(organizationCopy[lang])) expect(text.trim().length).toBeGreaterThan(3)
    }
    expect(organizationCopy.bg.title).not.toBe(organizationCopy.de.title)
    expect(organizationCopy.ro.title).not.toBe(organizationCopy.de.title)
  })

  it("normalizes and bounds the company name", () => {
    expect(normalizeOrganizationName("  Muster   Bau  GmbH ")).toBe("Muster Bau GmbH")
    expect(normalizeOrganizationName("x")).toBeNull()
    expect(normalizeOrganizationName("x".repeat(201))).toBeNull()
    expect(normalizeOrganizationName("bad\u0000name")).toBeNull()
    expect(normalizeOrganizationName(42)).toBeNull()
  })
})
