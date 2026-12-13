import { describe, expect, it } from "vitest"
import { defaultGoogleReturnPath, localeFromGoogleReturnPath, safeGoogleReturnPath } from "./return-path"

describe("Google OAuth return paths", () => {
  it("allows only the localized onboarding and integration destinations", () => {
    expect(safeGoogleReturnPath("/de/onboarding/email")).toBe("/de/onboarding/email")
    expect(safeGoogleReturnPath("/bg/konto/integrationen/email")).toBe("/bg/konto/integrationen/email")
  })

  it("returns to the Vollmacht page that embeds the connect card", () => {
    expect(safeGoogleReturnPath("/bg/konto/vollmacht")).toBe("/bg/konto/vollmacht")
  })

  it("rejects external, ambiguous, and unapproved paths", () => {
    for (const value of ["https://evil.example", "//evil.example", "/\\evil", "/bg/dashboard", "/de/onboarding/email?next=/", "/bg/onboarding/email#fragment", "/%2f%2fevil.example"]) {
      expect(safeGoogleReturnPath(value)).toBeNull()
    }
    expect(safeGoogleReturnPath(null)).toBeNull()
  })

  it("provides locale-preserving defaults", () => {
    expect(defaultGoogleReturnPath("de")).toBe("/de/konto/integrationen/email")
    expect(localeFromGoogleReturnPath("/bg/onboarding/email")).toBe("bg")
  })
})
