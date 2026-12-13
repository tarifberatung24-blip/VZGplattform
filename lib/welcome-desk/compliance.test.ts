import { describe, expect, it } from "vitest"
import { buildComplianceCounts, complianceCsv, complianceLevel, emptyCounts } from "./compliance"
import { complianceCopy } from "./compliance-copy"

const today = "2026-12-13"

describe("buildComplianceCounts", () => {
  it("splits trainings and company rules and flags overdue trainings", () => {
    const counts = buildComplianceCounts({
      today,
      assignments: [
        { caseId: "a", status: "open", dueDate: "2026-12-01", readConfirm: false },
        { caseId: "a", status: "open", dueDate: "2026-12-20", readConfirm: false },
        { caseId: "a", status: "open", dueDate: null, readConfirm: false },
        { caseId: "a", status: "failed", dueDate: null, readConfirm: false },
        { caseId: "a", status: "passed", dueDate: null, readConfirm: false },
        { caseId: "a", status: "open", dueDate: "2026-01-01", readConfirm: true },
        { caseId: "a", status: "passed", dueDate: null, readConfirm: true },
      ],
      receipts: [],
      deadlines: [],
    }).get("a")!
    expect(counts.trainingsOpen).toBe(3)
    expect(counts.trainingsOverdue).toBe(1)
    expect(counts.trainingsFailed).toBe(1)
    expect(counts.trainingsPassed).toBe(1)
    expect(counts.rulesOpen).toBe(1)
    expect(counts.rulesConfirmed).toBe(1)
  })

  it("counts only receipts that need a confirmation as pending", () => {
    const counts = buildComplianceCounts({
      today,
      assignments: [],
      receipts: [
        { caseId: "b", requiresAck: true, acknowledgedAt: null },
        { caseId: "b", requiresAck: false, acknowledgedAt: null },
        { caseId: "b", requiresAck: true, acknowledgedAt: "2026-12-10T10:00:00Z" },
      ],
      deadlines: [],
    }).get("b")!
    expect(counts.receiptsPending).toBe(1)
    expect(counts.receiptsConfirmed).toBe(1)
  })

  it("puts open deadlines into overdue or the next 30 days and skips closed ones", () => {
    const counts = buildComplianceCounts({
      today,
      assignments: [],
      receipts: [],
      deadlines: [
        { caseId: "c", dueDate: "2026-12-12", status: "open" },
        { caseId: "c", dueDate: "2026-12-13", status: "open" },
        { caseId: "c", dueDate: "2027-01-12", status: "open" },
        { caseId: "c", dueDate: "2027-01-13", status: "open" },
        { caseId: "c", dueDate: "2026-11-01", status: "done" },
        { caseId: "c", dueDate: "2026-11-01", status: "dismissed" },
      ],
    }).get("c")!
    expect(counts.deadlinesOverdue).toBe(1)
    expect(counts.deadlinesSoon).toBe(2)
  })

  it("keeps workers apart", () => {
    const map = buildComplianceCounts({
      today,
      assignments: [{ caseId: "x", status: "open", dueDate: null, readConfirm: false }],
      receipts: [{ caseId: "y", requiresAck: true, acknowledgedAt: null }],
      deadlines: [],
    })
    expect(map.get("x")!.receiptsPending).toBe(0)
    expect(map.get("y")!.trainingsOpen).toBe(0)
    expect(map.has("z")).toBe(false)
  })
})

describe("complianceLevel", () => {
  it("is clear when nothing is open", () => {
    expect(complianceLevel(emptyCounts())).toBe("clear")
  })
  it("is open for waiting items or open checklist steps", () => {
    expect(complianceLevel({ ...emptyCounts(), rulesOpen: 1 })).toBe("open")
    expect(complianceLevel({ ...emptyCounts(), deadlinesSoon: 1 })).toBe("open")
    expect(complianceLevel(emptyCounts(), 2)).toBe("open")
  })
  it("is urgent for overdue or failed items", () => {
    expect(complianceLevel({ ...emptyCounts(), trainingsOverdue: 1, trainingsOpen: 1 })).toBe("urgent")
    expect(complianceLevel({ ...emptyCounts(), trainingsFailed: 1 })).toBe("urgent")
    expect(complianceLevel({ ...emptyCounts(), deadlinesOverdue: 1 })).toBe("urgent")
  })
})

describe("complianceCsv", () => {
  it("writes a BOM, semicolons and guards against formula injection", () => {
    const csv = complianceCsv(
      [{ name: "=HYPERLINK(\"x\")", site: "Halle; Nord", counts: { ...emptyCounts(), trainingsOpen: 2 }, openSteps: 1 }],
      complianceCopy.de.csvHeaders,
    )
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    const lines = csv.slice(1).trimEnd().split("\r\n")
    expect(lines).toHaveLength(2)
    expect(lines[0].split(";")).toHaveLength(complianceCopy.de.csvHeaders.length)
    expect(lines[1].startsWith("\"'=HYPERLINK(\"\"x\"\")\"")).toBe(true)
    expect(lines[1]).toContain("\"Halle; Nord\"")
  })
  it("has the same number of de and bg headers", () => {
    expect(complianceCopy.bg.csvHeaders).toHaveLength(complianceCopy.de.csvHeaders.length)
  })
})

describe("compliance copy", () => {
  it("never claims the employer is compliant", () => {
    const text = JSON.stringify(complianceCopy).toLowerCase()
    expect(text).not.toMatch(/\bcompliant\b|rechtskonform|gesetzeskonform/)
  })
})
