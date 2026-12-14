import { describe, expect, it } from "vitest"
import { buildAttentionList, buildControlTower, type ControlTowerInput } from "./view-model"

/**
 * The Control Tower must distinguish empty from unavailable, and must order
 * attention items by what actually blocks a human.
 */

const base: ControlTowerInput = {
  locale: "bg",
  firstName: "Anna",
  businessProfile: { businessName: "Anna GmbH", industry: "Handwerk" },
  cases: [
    { id: "c1", title: "Steuererklärung", status: "collecting_data", createdAt: "2026-01-01", scope: "personal" },
    { id: "c2", title: "Diagnose", status: "draft_ready", createdAt: "2026-01-02", scope: "business" },
  ],
  deadlines: [{ id: "d1", title: "Einspruch", dueAt: "2026-02-01", status: "open" }],
  documents: [
    { id: "doc1", filename: "a.pdf", processingStatus: "needs_review", createdAt: "2026-01-03" },
    { id: "doc2", filename: "b.pdf", processingStatus: "processed", createdAt: "2026-01-04" },
  ],
  runs: [{ id: "r1", objective: "Check", status: "completed", createdAt: "2026-01-05" }],
  approvals: [{ id: "ap1", summary: "Letter ready", runId: "r1", requestedAt: "2026-01-05" }],
  nextActions: [],
  awaitingApprovalCount: 1,
}

describe("buildControlTower", () => {
  it("splits cases into personal and business", () => {
    const tower = buildControlTower(base)
    expect(tower.personalCases.items.map((item) => item.id)).toEqual(["c1"])
    expect(tower.businessCases.items.map((item) => item.id)).toEqual(["c2"])
    expect(tower.personalCases.state).toBe("ready")
  })

  it("marks a genuinely empty section as empty, not unavailable", () => {
    const tower = buildControlTower({ ...base, cases: [] })
    expect(tower.personalCases.state).toBe("empty")
    expect(tower.personalCases.items).toEqual([])
  })

  it("marks an unloaded section as unavailable, distinct from empty", () => {
    const tower = buildControlTower({ ...base, runs: null })
    expect(tower.runs.state).toBe("unavailable")
    expect(tower.runs.items).toEqual([])
  })

  it("reports whether a business profile exists", () => {
    expect(buildControlTower(base).hasBusinessProfile).toBe(true)
    expect(buildControlTower({ ...base, businessProfile: null }).hasBusinessProfile).toBe(false)
  })

  it("carries the awaiting approval count through", () => {
    expect(buildControlTower(base).awaitingApprovalCount).toBe(1)
    expect(buildControlTower({ ...base, awaitingApprovalCount: null }).awaitingApprovalCount).toBeNull()
  })

  it("tracks Welcome Desk actions as ready, empty, or unavailable", () => {
    expect(buildControlTower({ ...base, nextActions: null }).nextActions.state).toBe("unavailable")
    expect(buildControlTower(base).nextActions.state).toBe("empty")
    expect(buildControlTower({
      ...base,
      nextActions: [{
        id: "step:1",
        priority: 1,
        kind: "openStep",
        caseId: "case-1",
        href: "/guide/case-1",
        copyKey: "openStep",
      }],
    }).nextActions.state).toBe("ready")
  })
})

describe("buildAttentionList", () => {
  it("orders approvals before deadlines before document reviews", () => {
    const attention = buildAttentionList(base)
    expect(attention.map((item) => item.kind)).toEqual(["approval", "deadline", "document_review"])
  })

  it("includes only documents that need review", () => {
    const attention = buildAttentionList(base)
    expect(attention.filter((item) => item.kind === "document_review").map((item) => item.id)).toEqual(["doc1"])
  })

  it("skips deadlines that are already closed", () => {
    const attention = buildAttentionList({ ...base, deadlines: [{ id: "d9", title: "Done", dueAt: "2026-01-01", status: "done" }] })
    expect(attention.some((item) => item.kind === "deadline")).toBe(false)
  })

  it("sorts undated deadlines last", () => {
    const attention = buildAttentionList({
      ...base,
      approvals: [],
      documents: [],
      deadlines: [
        { id: "d-none", title: "No date", dueAt: null, status: "open" },
        { id: "d-soon", title: "Soon", dueAt: "2026-02-01", status: "open" },
      ],
    })
    expect(attention.map((item) => item.id)).toEqual(["d-soon", "d-none"])
  })

  it("routes each kind to the right surface", () => {
    const attention = buildAttentionList(base)
    expect(attention.find((item) => item.kind === "approval")?.href).toBe("/bg/business")
    expect(attention.find((item) => item.kind === "document_review")?.href).toBe("/bg/documents")
  })

  it("routes letter and Welcome Desk deadlines and case letters to their own surfaces", () => {
    const attention = buildAttentionList({
      ...base,
      approvals: [],
      deadlines: [{ id: "letter:doc-1", title: "Letter", dueAt: "2026-02-01", status: "due", source: "letter", href: "/dashboard?view=brief&doc=doc-1" }],
      documents: [{ id: "src-1", filename: "Case", processingStatus: "needs_review", createdAt: "2026-01-01", kind: "letter", href: "/guide/case-1" }],
    })
    expect(attention.find((item) => item.kind === "deadline")?.href).toBe("/bg/dashboard?view=brief&doc=doc-1")
    expect(attention.find((item) => item.kind === "document_review")?.href).toBe("/bg/guide/case-1")
  })

  it("reports the new sections and hides Welcome Desk unless the caller enables it", () => {
    const tower = buildControlTower(base)
    expect(tower.showWelcomeDesk).toBe(false)
    expect(tower.contracts.state).toBe("empty")
    expect(tower.notifications.state).toBe("empty")
    expect(tower.history.state).toBe("empty")
    const loaded = buildControlTower({
      ...base,
      showWelcomeDesk: true,
      contracts: null,
      history: [{ id: "a1", action: "case_created", caseId: null, createdAt: "2026-01-01" }],
    })
    expect(loaded.showWelcomeDesk).toBe(true)
    expect(loaded.contracts.state).toBe("unavailable")
    expect(loaded.history.state).toBe("ready")
  })

  it("is empty when every source is empty", () => {
    const attention = buildAttentionList({ ...base, approvals: [], deadlines: [], documents: [] })
    expect(attention).toEqual([])
  })

  it("is empty when the sources are unavailable", () => {
    const attention = buildAttentionList({ ...base, approvals: null, deadlines: null, documents: null })
    expect(attention).toEqual([])
  })
})
