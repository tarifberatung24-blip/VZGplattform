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

  it("allows the dashboard chat path with a strict start or case query", () => {
    expect(safeGoogleReturnPath("/bg/dashboard")).toBe("/bg/dashboard")
    expect(safeGoogleReturnPath("/de/dashboard?start=email")).toBe("/de/dashboard?start=email")
    const caseId = "22222222-2222-4222-8222-222222222222"
    expect(safeGoogleReturnPath(`/bg/dashboard?case=${caseId}`)).toBe(`/bg/dashboard?case=${caseId}`)
    expect(safeGoogleReturnPath(`/de/dashboard?case=${caseId}&start=email`)).toBe(`/de/dashboard?case=${caseId}&start=email`)
  })

  it("rejects external, ambiguous, and unapproved paths", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/\\evil",
      "/de/onboarding/email?next=/",
      "/bg/onboarding/email#fragment",
      "/%2f%2fevil.example",
      "/bg/dashboard?next=https://evil.example",
      "/bg/dashboard?start=unknown",
      "/bg/dashboard?case=not-a-uuid",
      "/bg/dashboard?case=22222222-2222-4222-8222-222222222222&case=33333333-3333-4333-8333-333333333333",
      "/bg/dashboard?start=email&",
      "/bg/dashboard?start=email%2F..",
    ]) {
      expect(safeGoogleReturnPath(value)).toBeNull()
    }
    expect(safeGoogleReturnPath(null)).toBeNull()
  })

  it("provides locale-preserving defaults", () => {
    expect(defaultGoogleReturnPath("de")).toBe("/de/konto/integrationen/email")
    expect(localeFromGoogleReturnPath("/bg/onboarding/email")).toBe("bg")
  })
})
