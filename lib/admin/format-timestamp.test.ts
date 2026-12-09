import { describe, expect, it } from "vitest"
import { formatAdminTimestamp } from "./format-timestamp"

describe("formatAdminTimestamp", () => {
  it("does not throw for either admin locale and renders Berlin time", () => {
    const iso = "2026-12-09T19:54:03.000Z"
    for (const locale of ["de", "bg"] as const) {
      const text = formatAdminTimestamp(iso, locale)
      expect(text).toContain("20:54:03")
      expect(text).toContain("2026")
    }
  })

  it("renders an unparseable value as a dash instead of throwing", () => {
    expect(formatAdminTimestamp("not a date", "de")).toBe("—")
  })

  it("documents the Intl rule that crashed production: dateStyle + timeZoneName throws", () => {
    expect(() => new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "medium", timeZoneName: "short" })).toThrow(TypeError)
  })
})
