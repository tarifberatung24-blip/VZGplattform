import { describe, expect, it } from "vitest"
import { buildTaskList, countReadiness, deriveWorkerReadiness, type ReadinessCase } from "./worker-readiness"

const TODAY = "2026-12-13"

function worker(id: string, checklist: ReadinessCase["checklist"]): ReadinessCase {
  return { id, title: `Welcome Desk · ${id}`, institution: null, checklist }
}

describe("deriveWorkerReadiness", () => {
  it("is ready only when every applicable step is done", () => {
    expect(deriveWorkerReadiness([{ key: "a", status: "done" }, { key: "b", status: "not_applicable" }], TODAY).state).toBe("ready")
  })

  it("is never ready when nothing is applicable", () => {
    expect(deriveWorkerReadiness([{ key: "a", status: "not_applicable" }], TODAY).state).toBe("action")
  })

  it("needs action for open steps that are not late", () => {
    const result = deriveWorkerReadiness([{ key: "a", status: "todo", dueDate: "2026-12-13" }, { key: "b", status: "done" }], TODAY)
    expect(result).toEqual({ state: "action", open: 1, overdue: 0, blocked: 0 })
  })

  it("is at risk when a step is blocked or overdue", () => {
    expect(deriveWorkerReadiness([{ key: "a", status: "blocked" }], TODAY).state).toBe("risk")
    expect(deriveWorkerReadiness([{ key: "a", status: "in_progress", dueDate: "2026-12-12" }], TODAY)).toEqual({ state: "risk", open: 1, overdue: 1, blocked: 0 })
  })

  it("ignores a past due date on a finished step", () => {
    expect(deriveWorkerReadiness([{ key: "a", status: "done", dueDate: "2026-01-01" }], TODAY).state).toBe("ready")
  })
})

describe("countReadiness", () => {
  it("counts each worker once", () => {
    expect(countReadiness([
      worker("1", [{ key: "a", status: "done" }]),
      worker("2", [{ key: "a", status: "todo" }]),
      worker("3", [{ key: "a", status: "blocked" }]),
      worker("4", [{ key: "a", status: "todo" }]),
    ], TODAY)).toEqual({ ready: 1, action: 2, risk: 1 })
  })
})

describe("buildTaskList", () => {
  const cases = [
    worker("Ana", [
      { key: "anmeldung", status: "todo", dueDate: "2026-12-20", assigneeId: "u1" },
      { key: "bankkonto", status: "done", dueDate: "2026-12-01" },
    ]),
    worker("Ivan", [
      { key: "steuer_id", status: "todo", dueDate: "2026-12-10", assigneeId: null },
      { key: "krankenkasse", status: "blocked" },
      { key: "kindergeld", status: "not_applicable" },
      { key: "sv_nummer", status: "todo" },
    ]),
  ]

  it("lists open steps: overdue, then blocked, then by date, undated last", () => {
    expect(buildTaskList(cases, TODAY).map((task) => task.id)).toEqual([
      "Ivan:steuer_id",
      "Ivan:krankenkasse",
      "Ana:anmeldung",
      "Ivan:sv_nummer",
    ])
  })

  it("flags overdue steps", () => {
    expect(buildTaskList(cases, TODAY, "overdue").map((task) => task.id)).toEqual(["Ivan:steuer_id"])
  })

  it("filters by assignee", () => {
    expect(buildTaskList(cases, TODAY, "mine", "u1").map((task) => task.id)).toEqual(["Ana:anmeldung"])
    expect(buildTaskList(cases, TODAY, "mine", null)).toEqual([])
    expect(buildTaskList(cases, TODAY, "unassigned").map((task) => task.id)).toEqual(["Ivan:steuer_id", "Ivan:krankenkasse", "Ivan:sv_nummer"])
  })
})
