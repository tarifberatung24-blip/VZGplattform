import { describe, expect, it } from "vitest"
import { buildControlTower, type ControlTowerInput } from "./view-model"
import { buildModules } from "./modules"

const base: ControlTowerInput = {
  locale: "de",
  firstName: null,
  businessProfile: null,
  cases: [
    { id: "c1", title: "Kindergeld", status: "collecting_data", createdAt: "2026-12-01", scope: "personal" },
    { id: "c2", title: "Done", status: "completed", createdAt: "2026-11-01", scope: "personal" },
  ],
  deadlines: [
    { id: "letter:d1", title: "Frist", dueAt: "2026-12-18", status: "due", source: "letter" },
    { id: "r1", title: "Reminder", dueAt: "2027-02-01", status: "open", source: "reminder" },
  ],
  documents: [{ id: "doc1", filename: "a.pdf", processingStatus: "needs_review", createdAt: "2026-12-01", kind: "upload" }],
  contracts: [
    { id: "k1", title: "Strom", providerName: "X", status: "active", cancellationDeadline: "2027-01-05" },
    { id: "k2", title: "Gas", providerName: "Y", status: "active", cancellationDeadline: "2026-12-01" },
  ],
  runs: [],
  approvals: [],
  nextActions: [],
  awaitingApprovalCount: 0,
}

const byId = (input: ControlTowerInput) =>
  Object.fromEntries(buildModules(buildControlTower(input), "2026-12-14").map((module) => [module.id, module]))

describe("buildModules", () => {
  it("counts live data per module with urgent counts first", () => {
    const modules = byId(base)
    expect(modules.letters.counts).toEqual([
      { key: "dueSoon", value: 1, urgent: true },
      { key: "open", value: 1, urgent: false },
    ])
    expect(modules.deadlines.counts).toEqual([{ key: "open", value: 1, urgent: false }])
    expect(modules.documents.counts[0]).toEqual({ key: "needsReview", value: 1, urgent: true })
    expect(modules.cases.counts).toEqual([{ key: "open", value: 1, urgent: false }])
    // Only the future deadline within 30 days counts; a passed one does not.
    expect(modules.contracts.counts[0]).toEqual({ key: "cancelSoon", value: 1, urgent: true })
    expect(modules.contracts.href).toBe("/vertraege")
  })

  it("hides Welcome Desk without access and turns business into a set-up card without a profile", () => {
    const modules = byId(base)
    expect(modules.welcomeDesk).toBeUndefined()
    expect(modules.business.needsSetup).toBe(true)
    const withAccess = byId({ ...base, showWelcomeDesk: true, businessProfile: { businessName: "ACME", industry: null } })
    expect(withAccess.welcomeDesk.href).toBe("/welcome-desk/standort")
    expect(withAccess.business.needsSetup).toBe(false)
  })

  it("reports unavailable sources instead of zero", () => {
    const modules = byId({ ...base, contracts: null, documents: null })
    expect(modules.contracts.state).toBe("unavailable")
    expect(modules.documents.state).toBe("unavailable")
    expect(modules.contracts.counts).toEqual([])
  })
})
