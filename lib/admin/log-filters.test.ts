import { describe, expect, it } from "vitest"
import { joinSourceErrors, normalizeModule, normalizePage, normalizeSeverity, severityEvent, toIsoBound } from "./log-filters"

describe("admin log filters", () => {
  it("turns a date into the start of that day", () => {
    expect(toIsoBound("2026-11-07", false)).toBe("2026-11-07T00:00:00.000Z")
  })

  it("turns a date into the end of that day", () => {
    expect(toIsoBound("2026-11-07", true)).toBe("2026-11-07T23:59:59.999Z")
  })

  it("returns null for a missing or invalid bound", () => {
    expect(toIsoBound(undefined, false)).toBeNull()
    expect(toIsoBound("", false)).toBeNull()
    expect(toIsoBound("not-a-date", true)).toBeNull()
  })

  it("normalises the page number to a positive integer", () => {
    expect(normalizePage(undefined)).toBe(1)
    expect(normalizePage(0)).toBe(1)
    expect(normalizePage(-3)).toBe(1)
    expect(normalizePage(2.7)).toBe(2)
    expect(normalizePage(5)).toBe(5)
  })

  it("accepts only constraint-valid module names", () => {
    expect(normalizeModule(" Welcome-Desk ")).toBe("welcome-desk")
    expect(normalizeModule("x'; drop")).toBeNull()
    expect(normalizeModule(undefined)).toBeNull()
  })

  it("maps severity onto the product event name", () => {
    expect(normalizeSeverity("error")).toBe("error")
    expect(normalizeSeverity("bogus")).toBeNull()
    expect(severityEvent("error")).toBe("client_error")
    expect(severityEvent("info")).toBe("page_view")
  })

  it("reports every failed source instead of hiding it", () => {
    expect(joinSourceErrors({ a: null, b: { message: "x" }, c: { message: "y" } })).toBe("b: x; c: y")
    expect(joinSourceErrors({ a: null })).toBeNull()
  })
})
