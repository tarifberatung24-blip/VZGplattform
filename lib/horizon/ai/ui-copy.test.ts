import { describe, expect, it } from "vitest"
import { operatingAgentsCopy } from "./ui-copy"

describe("Operating-agents panel copy", () => {
  it("keeps the same keys in both locales", () => {
    const bg = Object.keys(operatingAgentsCopy.bg).sort()
    const de = Object.keys(operatingAgentsCopy.de).sort()
    expect(de).toEqual(bg)
  })

  it("has no empty string in either locale", () => {
    for (const [locale, copy] of Object.entries(operatingAgentsCopy)) {
      for (const [key, value] of Object.entries(copy)) {
        expect(value, `${locale}.${key} must not be empty`).toBeTruthy()
      }
    }
  })

  it("translates independently rather than copying one locale into the other", () => {
    // A handful of keys that must differ; a word-for-word copy would be a
    // translation bug, not a style choice.
    expect(operatingAgentsCopy.bg.title).not.toBe(operatingAgentsCopy.de.title)
    expect(operatingAgentsCopy.bg.routeButton).not.toBe(operatingAgentsCopy.de.routeButton)
    expect(operatingAgentsCopy.bg.routeSuccess).not.toBe(operatingAgentsCopy.de.routeSuccess)
  })
})
