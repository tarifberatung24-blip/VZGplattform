import { describe, expect, it } from "vitest"
import { trapTarget } from "./focus-trap"

describe("trapTarget (audit L11)", () => {
  const items = ["a", "b", "c"]
  it("wraps forward from the last control to the first", () => expect(trapTarget(items, "c", false)).toBe("a"))
  it("wraps backward from the first control to the last", () => expect(trapTarget(items, "a", true)).toBe("c"))
  it("leaves middle controls to the browser", () => {
    expect(trapTarget(items, "b", false)).toBeNull()
    expect(trapTarget(items, "b", true)).toBeNull()
  })
  it("pulls focus in when it is outside the dialog", () => {
    expect(trapTarget(items, null, false)).toBe("a")
    expect(trapTarget(items, null, true)).toBe("c")
  })
  it("does nothing for an empty dialog", () => expect(trapTarget([], null, false)).toBeNull())
})
