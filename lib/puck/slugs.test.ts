import { describe, expect, it } from "vitest"
import { isPuckSlug } from "./slugs"

describe("isPuckSlug", () => {
  it("accepts the same slugs the site_pages table allows", () => {
    expect(isPuckSlug("qa-nonexistent-slug-startup-qa-bot")).toBe(true)
    expect(isPuckSlug("about")).toBe(true)
    expect(isPuckSlug("a")).toBe(true)
  })

  it("rejects slugs that can never exist as a published page", () => {
    expect(isPuckSlug("")).toBe(false)
    expect(isPuckSlug("Not-Valid")).toBe(false)
    expect(isPuckSlug("-leading")).toBe(false)
    expect(isPuckSlug("trailing-")).toBe(false)
    expect(isPuckSlug("double--dash")).toBe(false)
    expect(isPuckSlug("has_underscore")).toBe(false)
    expect(isPuckSlug("a".repeat(81))).toBe(false)
  })
})
