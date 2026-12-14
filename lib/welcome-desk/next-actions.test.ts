import { describe, expect, it } from "vitest"
import { buildNextActions, type NextActionChecklistItem } from "./next-actions"

const NOW = "2026-12-12T12:00:00.000Z"
const item = (overrides: Partial<NextActionChecklistItem> = {}): NextActionChecklistItem => ({
  id: "step-1",
  caseId: "case-1",
  ownerId: "user-1",
  stepKey: "anmeldung",
  status: "todo",
  dueAt: "2026-12-11",
  assigneeId: null,
  ...overrides,
})

const emptySources = {
  userId: "user-1",
  items: [] as NextActionChecklistItem[],
  notifications: [],
  pendingDecisions: [],
  unverifiedDocs: [],
  now: NOW,
}

describe("buildNextActions", () => {
  it("treats date-only due dates as overdue by the Europe/Berlin calendar day (00:00-01:00 edge)", () => {
    const items = [item({ id: "edge", dueAt: "2026-12-11" })]
    // 00:30 on 12 December in Berlin, still 11 December in UTC: the step is overdue.
    expect(buildNextActions({ ...emptySources, role: "owner", items, now: "2026-12-11T23:30:00.000Z" }).length).toBeGreaterThan(0)
    // 23:30 on 11 December in Berlin: the due day has not passed yet.
    expect(buildNextActions({ ...emptySources, role: "owner", items, now: "2026-12-11T22:30:00.000Z" })).toEqual([])
  })

  it.each(["owner", "admin"] as const)("returns urgent manager actions for role %s", (role) => {
    const actions = buildNextActions({
      ...emptySources,
      role,
      items: [
        item({ id: "unassigned", dueAt: "2026-12-10" }),
        item({ id: "assigned", dueAt: "2026-12-09", assigneeId: "user-2" }),
        item({ id: "future", dueAt: "2026-12-15" }),
        item({ id: "done", dueAt: "2026-12-01", status: "done" }),
      ],
      pendingDecisions: [{ id: "decision-1", candidateId: "candidate-1", createdAt: "2026-12-11T10:00:00.000Z" }],
      unverifiedDocs: [{ id: "doc-1", ownerId: "user-2", caseId: null, candidateId: "candidate-1", createdAt: "2026-12-11T09:00:00.000Z" }],
    })

    expect(actions.map((action) => action.copyKey)).toEqual([
      "unassignedOverdueStep",
      "pendingDecision",
      "overdueStep",
      "unverifiedDocument",
    ])
    expect(actions[1]?.href).toBe("/welcome-desk/standort?view=hiring")
    expect(actions[0]?.caseId).toBe("case-1")
  })

  it("limits the manager list to seven and orders equal priorities by due date then id", () => {
    const actions = buildNextActions({
      ...emptySources,
      role: "admin",
      items: Array.from({ length: 9 }, (_, index) => item({
        id: `step-${9 - index}`,
        dueAt: index < 2 ? "2026-12-10" : "2026-12-11",
        assigneeId: "user-2",
      })),
    })
    expect(actions).toHaveLength(7)
    expect(actions.slice(0, 2).map((action) => action.id)).toEqual(["overdue:step-8", "overdue:step-9"])
  })

  it("includes only the member's overdue or next-seven-day assigned steps and unread notifications", () => {
    const actions = buildNextActions({
      ...emptySources,
      role: "member",
      items: [
        item({ id: "overdue", assigneeId: "user-1", dueAt: "2026-12-11" }),
        item({ id: "due-soon", assigneeId: "user-1", dueAt: "2026-12-19" }),
        item({ id: "not-mine", assigneeId: "user-2", dueAt: "2026-12-11" }),
        item({ id: "too-far", assigneeId: "user-1", dueAt: "2026-12-20" }),
      ],
      notifications: [{ id: "unread", readAt: null }, { id: "read", readAt: "2026-12-11T10:00:00.000Z" }],
    })
    expect(actions.map((action) => action.copyKey)).toEqual([
      "assignedStepOverdue",
      "assignedStepDueSoon",
      "unreadNotification",
    ])
  })

  it("treats a date-only due date as current through the end of that day", () => {
    const today = item({ id: "due-today", assigneeId: "user-1", dueAt: "2026-12-12" })
    expect(buildNextActions({
      ...emptySources,
      role: "owner",
      items: [today],
    })).toEqual([])
    expect(buildNextActions({
      ...emptySources,
      role: "member",
      items: [today],
    }).map((action) => action.copyKey)).toEqual(["assignedStepDueSoon"])
  })

  it("includes only the worker's own open steps and documents", () => {
    const actions = buildNextActions({
      ...emptySources,
      role: "worker",
      items: [
        item({ id: "mine", ownerId: "user-1", dueAt: null }),
        item({ id: "other", ownerId: "user-2", dueAt: null }),
        item({ id: "closed", status: "done", dueAt: null }),
      ],
      unverifiedDocs: [
        { id: "mine-doc", ownerId: "user-1", caseId: "case-1", candidateId: null, createdAt: "2026-12-10T09:00:00.000Z" },
        { id: "other-doc", ownerId: "user-2", caseId: "case-2", candidateId: null, createdAt: "2026-12-10T09:00:00.000Z" },
      ],
    })
    expect(actions.map((action) => action.copyKey)).toEqual(["openStep", "openDocument"])
    expect(actions[0]?.href).toBe("/guide/case-1")
    expect(actions[1]?.href).toBe("/guide/case-1")
  })

  it("uses only the supported Welcome Desk people view for manager checklist links", () => {
    const actions = buildNextActions({
      ...emptySources,
      role: "owner",
      items: [item({ assigneeId: "user-2" })],
    })
    expect(actions[0]?.href).toBe("/welcome-desk/standort?view=people")
  })

  it("returns no actions for empty or unavailable sources", () => {
    expect(buildNextActions({ ...emptySources, role: "owner" })).toEqual([])
    expect(buildNextActions({
      ...emptySources,
      role: "member",
      items: null,
      notifications: null,
    })).toEqual([])
    expect(buildNextActions({
      ...emptySources,
      role: "worker",
      items: null,
      unverifiedDocs: null,
    })).toEqual([])
  })
})
