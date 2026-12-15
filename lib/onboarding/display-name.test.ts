import { describe, expect, it } from "vitest"
import { greetingFirstName } from "./display-name"

describe("greetingFirstName", () => {
  it("prefers the onboarding profile name over the sign-up metadata", () => {
    expect(greetingFirstName("Тест", { first_name: "HORIZON Test" })).toBe("Тест")
  })

  it("falls back to the sign-up metadata when the profile has no name", () => {
    expect(greetingFirstName(null, { first_name: " Ana " })).toBe("Ana")
    expect(greetingFirstName("   ", { first_name: "Ana" })).toBe("Ana")
  })

  it("returns null when neither has a usable name", () => {
    expect(greetingFirstName(undefined, undefined)).toBeNull()
    expect(greetingFirstName(42, { first_name: 7 })).toBeNull()
  })
})
