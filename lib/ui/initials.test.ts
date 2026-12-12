import { describe, expect, it } from "vitest"

import { initialsFromName } from "./initials"

describe("initialsFromName", () => {
  it("returns an empty string for missing, blank and non-string input", () => {
    expect(initialsFromName(undefined)).toBe("")
    expect(initialsFromName(null)).toBe("")
    expect(initialsFromName("")).toBe("")
    expect(initialsFromName("   ")).toBe("")
    expect(initialsFromName(42 as unknown as string)).toBe("")
  })

  it("uses the first letter of the first and last word", () => {
    expect(initialsFromName("Anna")).toBe("A")
    expect(initialsFromName("Anna Maria Schmidt")).toBe("AS")
    expect(initialsFromName("  anna   maria  ")).toBe("AM")
  })

  it("keeps non-latin letters and caps the result at two characters", () => {
    expect(initialsFromName("Жана")).toBe("Ж")
    expect(initialsFromName("Жана Петрова")).toBe("ЖП")
    expect(initialsFromName("ана мария смит")).toBe("АС")
  })
})
