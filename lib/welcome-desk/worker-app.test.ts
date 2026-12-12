import { describe, expect, it } from "vitest"
import { buildWorkerFeed, parseWorkerTab, workerBadges } from "./worker-app"

describe("worker app", () => {
  it("parses tabs and defaults to home", () => {
    expect(parseWorkerTab("trainings")).toBe("trainings")
    expect(parseWorkerTab("admin")).toBe("home")
    expect(parseWorkerTab(undefined)).toBe("home")
  })

  it("orders overdue items first, then by date, and skips closed items", () => {
    const feed = buildWorkerFeed({
      today: "2026-12-12",
      trainings: [
        { assignmentId: "t1", title: "Stapler", status: "open", dueDate: "2026-12-20" },
        { assignmentId: "t2", title: "Brand", status: "open", dueDate: "2026-12-01" },
        { assignmentId: "t3", title: "Done", status: "passed", dueDate: "2026-12-01" },
      ],
      deadlines: [
        { kind: "work_permit", dueDate: "2027-01-10", status: "open" },
        { kind: "a1", dueDate: "2027-06-01", status: "open" },
        { kind: "contract_end", dueDate: "2026-12-15", status: "done" },
      ],
      messages: [],
      steps: [{ key: "anmeldung", status: "todo" }, { key: "kindergeld", status: "todo", referralOnly: true }, { key: "bank", status: "done" }],
    })
    expect(feed.map((item) => item.id)).toEqual(["t2", "t1", "work_permit:2027-01-10", "documents"])
    expect(feed.find((item) => item.kind === "documents_missing")).toMatchObject({ count: 1 })
    expect(workerBadges(feed)).toEqual({ trainings: 2, conditions: 1, documents: 1, notifications: 4 })
  })

  it("shows a manager message only until the worker answered", () => {
    const base = { today: "2026-12-12", trainings: [], deadlines: [], steps: [] }
    const open = buildWorkerFeed({ ...base, messages: [
      { id: "m1", senderRole: "worker", createdAt: "2026-12-12T08:00:00Z" },
      { id: "m2", senderRole: "manager", createdAt: "2026-12-12T09:00:00Z" },
    ] })
    expect(open).toEqual([{ kind: "message", id: "m2", createdAt: "2026-12-12T09:00:00Z", tab: "chat" }])
    const answered = buildWorkerFeed({ ...base, messages: [
      { id: "m2", senderRole: "manager", createdAt: "2026-12-12T09:00:00Z" },
      { id: "m3", senderRole: "worker", createdAt: "2026-12-12T10:00:00Z" },
    ] })
    expect(answered).toEqual([])
  })
})
