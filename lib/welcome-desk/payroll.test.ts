import { describe, expect, it } from "vitest"
import { initialChecklistState, type ChecklistItemState } from "./checklist"
import {
  PAYROLL_REQUIRED_STEPS,
  berlinToday,
  derivePayrollReadiness,
  isIsoDate,
  isStepOverdue,
  parseChecklistMetaPatch,
  payrollHandoffIdempotencyKey,
} from "./payroll"

function withStatuses(statuses: Partial<Record<ChecklistItemState["key"], ChecklistItemState["status"]>>): ChecklistItemState[] {
  return initialChecklistState().map((item) => ({ ...item, status: statuses[item.key] ?? item.status }))
}

const ALL_DONE = { anmeldung: "done", steuer_id: "done", sv_nummer: "done", krankenkasse: "done", bankkonto: "done" } as const

describe("derivePayrollReadiness", () => {
  it("is not ready for a fresh checklist and lists every gating step", () => {
    const result = derivePayrollReadiness(initialChecklistState())
    expect(result.ready).toBe(false)
    expect(result.missing).toEqual([...PAYROLL_REQUIRED_STEPS])
  })

  it("is ready when every gating step is done, regardless of Kindergeld", () => {
    for (const kindergeld of ["todo", "blocked", "in_progress", "not_applicable", "done"] as const) {
      expect(derivePayrollReadiness(withStatuses({ ...ALL_DONE, kindergeld })).ready).toBe(true)
    }
  })

  it("never gates payroll on the optional work-permit step", () => {
    for (const arbeitserlaubnis of ["todo", "blocked", "in_progress", "not_applicable", "done"] as const) {
      expect(derivePayrollReadiness(withStatuses({ ...ALL_DONE, arbeitserlaubnis })).ready).toBe(true)
    }
  })

  it("accepts not_applicable only for Anmeldung", () => {
    expect(derivePayrollReadiness(withStatuses({ ...ALL_DONE, anmeldung: "not_applicable" })).ready).toBe(true)
    for (const key of ["steuer_id", "sv_nummer", "krankenkasse", "bankkonto"] as const) {
      const result = derivePayrollReadiness(withStatuses({ ...ALL_DONE, [key]: "not_applicable" }))
      expect(result.ready).toBe(false)
      expect(result.missing).toEqual([key])
    }
  })

  it("reports blocked gating steps and stays not ready", () => {
    const result = derivePayrollReadiness(withStatuses({ ...ALL_DONE, sv_nummer: "blocked" }))
    expect(result).toEqual({ ready: false, missing: ["sv_nummer"], blocked: ["sv_nummer"] })
  })

  it("treats missing rows as todo", () => {
    expect(derivePayrollReadiness([]).ready).toBe(false)
  })
})

describe("due dates", () => {
  it("validates real calendar dates only", () => {
    expect(isIsoDate("2027-02-28")).toBe(true)
    expect(isIsoDate("2028-02-29")).toBe(true)
    for (const bad of ["2027-02-29", "2027-13-01", "27-01-01", "2027-1-1", "1999-01-01", "2027-01-01T00:00", "", null, 20270101]) {
      expect(isIsoDate(bad)).toBe(false)
    }
  })

  it("uses the Berlin calendar day", () => {
    expect(berlinToday(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01")
    expect(berlinToday(new Date("2026-12-08T10:00:00Z"))).toBe("2026-12-08")
  })

  it("flags overdue steps that are not done or not applicable", () => {
    expect(isStepOverdue({ status: "todo", dueDate: "2026-12-07" }, "2026-12-08")).toBe(true)
    expect(isStepOverdue({ status: "blocked", dueDate: "2026-12-07" }, "2026-12-08")).toBe(true)
    expect(isStepOverdue({ status: "todo", dueDate: "2026-12-08" }, "2026-12-08")).toBe(false)
    expect(isStepOverdue({ status: "done", dueDate: "2026-12-01" }, "2026-12-08")).toBe(false)
    expect(isStepOverdue({ status: "not_applicable", dueDate: "2026-12-01" }, "2026-12-08")).toBe(false)
    expect(isStepOverdue({ status: "todo", dueDate: null }, "2026-12-08")).toBe(false)
  })
})

describe("parseChecklistMetaPatch", () => {
  const ID = "A5100000-0000-4000-8000-000000000002"

  it("keeps absent keys absent and accepts null to clear", () => {
    expect(parseChecklistMetaPatch({})).toEqual({})
    expect(parseChecklistMetaPatch({ dueDate: null, assigneeId: null })).toEqual({ dueDate: null, assigneeId: null })
  })

  it("accepts a date and a uuid (lower-cased)", () => {
    expect(parseChecklistMetaPatch({ dueDate: "2027-01-15", assigneeId: ID })).toEqual({ dueDate: "2027-01-15", assigneeId: ID.toLowerCase() })
  })

  it("rejects anything else", () => {
    expect(parseChecklistMetaPatch({ dueDate: "tomorrow" })).toBeNull()
    expect(parseChecklistMetaPatch({ dueDate: "" })).toBeNull()
    expect(parseChecklistMetaPatch({ assigneeId: "not-a-uuid" })).toBeNull()
    expect(parseChecklistMetaPatch({ assigneeId: 42 })).toBeNull()
  })
})

it("derives a stable per-case idempotency key", () => {
  expect(payrollHandoffIdempotencyKey("abc")).toBe("welcome-desk-payroll-handoff:abc")
  expect(payrollHandoffIdempotencyKey("ABC")).toBe(payrollHandoffIdempotencyKey("abc"))
})
