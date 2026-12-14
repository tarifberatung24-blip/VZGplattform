import { describe, expect, it } from "vitest"
import {
  addCalendarMonths,
  berlinDateOnly,
  classifyDeadline,
  DEADLINE_KINDS,
  DEADLINE_RULES,
  deriveFromAssignmentStart,
  REMINDER_WINDOWS_DAYS,
} from "./deadline-rules"

describe("Welcome Desk deadline rules", () => {
  it("keeps the supported deadline kinds and reminder windows together", () => {
    expect(DEADLINE_KINDS).toEqual(["work_permit", "a1", "contract_end", "equal_pay", "hud"])
    expect(REMINDER_WINDOWS_DAYS).toEqual([90, 30, 7])
    expect(DEADLINE_RULES.EQUAL_PAY_MONTHS).toBe(9)
    expect(DEADLINE_RULES.HUD_MONTHS).toBe(18)
  })

  it("derives equal-pay and HÜD dates from an assignment start", () => {
    expect(deriveFromAssignmentStart("2025-03-15")).toEqual([
      { kind: "equal_pay", dueDate: "2025-12-15" },
      { kind: "hud", dueDate: "2026-09-15" },
    ])
    expect(deriveFromAssignmentStart(null)).toEqual([])
  })

  it("clamps month-end dates and handles leap years without timezone shifts", () => {
    expect(addCalendarMonths("2024-01-31", 1)).toBe("2024-02-29")
    expect(addCalendarMonths("2023-01-31", 1)).toBe("2023-02-28")
    expect(deriveFromAssignmentStart("2024-02-29")).toEqual([
      { kind: "equal_pay", dueDate: "2024-11-29" },
      { kind: "hud", dueDate: "2025-08-29" },
    ])
  })

  it("classifies date-only deadlines at inclusive reminder boundaries", () => {
    // 23:59:59 on 1 January in Europe/Berlin (UTC+1).
    const now = new Date("2025-01-01T22:59:59.000Z")
    expect(classifyDeadline("2025-01-01", now)).toBe("due_7")
    expect(classifyDeadline("2025-01-08", now)).toBe("due_7")
    expect(classifyDeadline("2025-01-09", now)).toBe("due_30")
    expect(classifyDeadline("2025-01-31", now)).toBe("due_30")
    expect(classifyDeadline("2025-02-01", now)).toBe("due_90")
    expect(classifyDeadline("2025-04-01", now)).toBe("due_90")
    expect(classifyDeadline("2025-04-02", now)).toBe("ok")
    expect(classifyDeadline("2024-12-31", now)).toBe("overdue")
  })

  it("uses the Europe/Berlin calendar day between 00:00 and 01:00 Berlin time", () => {
    // 00:30 on 2 January in Berlin is still 1 January in UTC.
    const winter = new Date("2025-01-01T23:30:00.000Z")
    expect(berlinDateOnly(winter)).toBe("2025-01-02")
    expect(classifyDeadline("2025-01-01", winter)).toBe("overdue")
    expect(classifyDeadline("2025-01-02", winter)).toBe("due_7")
    // 23:30 on 1 January in Berlin: the deadline day has not passed yet.
    expect(classifyDeadline("2025-01-01", new Date("2025-01-01T22:30:00.000Z"))).toBe("due_7")
    // Summer time (UTC+2): 00:30 on 1 July in Berlin is 22:30 UTC on 30 June.
    expect(classifyDeadline("2025-06-30", new Date("2025-06-30T22:30:00.000Z"))).toBe("overdue")
  })

  it("rejects malformed or impossible date-only values", () => {
    expect(() => deriveFromAssignmentStart("2024-02-30")).toThrow(RangeError)
    expect(() => classifyDeadline("2025-1-01", new Date("2025-01-01T00:00:00.000Z"))).toThrow(RangeError)
    expect(() => classifyDeadline("2025-01-01", new Date("invalid"))).toThrow(RangeError)
  })
})
