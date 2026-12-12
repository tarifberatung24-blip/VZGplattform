import { describe, expect, it } from "vitest"
import {
  CHECKLIST_ORDER,
  CHECKLIST_STEP_KEYS,
  checklistStep,
  initialChecklistState,
  normalizeChecklistState,
  persistableChecklistState,
  renderChecklist,
  summarizeChecklist,
  type ChecklistItemState,
} from "./checklist"
import { computeChecklistReminders } from "./checklist-reminders"

describe("welcome desk checklist", () => {
  it("lists the checklist steps in a fixed order", () => {
    expect(CHECKLIST_STEP_KEYS).toEqual([
      "anmeldung",
      "arbeitserlaubnis",
      "steuer_id",
      "sv_nummer",
      "krankenkasse",
      "bankkonto",
      "kindergeld",
    ])
    expect(CHECKLIST_ORDER).toEqual(CHECKLIST_STEP_KEYS)
  })

  it("marks Kindergeld as referral-only and every other step as handled here", () => {
    expect(checklistStep("kindergeld").referralOnly).toBe(true)
    for (const key of CHECKLIST_STEP_KEYS.filter((entry) => entry !== "kindergeld")) {
      expect(checklistStep(key).referralOnly, key).toBe(false)
    }
  })

  it("describes work-permit evidence in all worker languages without making it mandatory", () => {
    const step = checklistStep("arbeitserlaubnis")
    expect(step.documents).toEqual(["work_permit"])
    expect(step.channel).toBe("employer")
    expect(step.label.bg).toBeTruthy()
    expect(step.label.ro).toBeTruthy()
    expect(step.label.de).toBeTruthy()
    expect(step.explain.bg).toContain("необходимо")
    expect(step.explain.ro).toContain("necesar")
    expect(step.explain.de).toContain("erforderlich")
  })

  it("gives every step a label and an explanation in all three worker languages", () => {
    for (const step of CHECKLIST_ORDER.map(checklistStep)) {
      for (const language of ["bg", "ro", "de"] as const) {
        expect(step.label[language].length, `${step.key}.label.${language}`).toBeGreaterThan(1)
        expect(step.explain[language].length, `${step.key}.explain.${language}`).toBeGreaterThan(1)
      }
    }
  })

  it("never puts tax advice in a step explanation", () => {
    // Steuerklasse and Steuererklärung are StBerG territory; a step explains the
    // procedure, it does not choose a class or prepare a return.
    for (const step of CHECKLIST_ORDER.map(checklistStep)) {
      const joined = [step.label.de, step.explain.de, step.explain.bg, step.explain.ro].join(" ").toLowerCase()
      expect(joined, `${step.key}`).not.toMatch(/steuerklasse wählen|steuerklasse waehlen|steuererklärung erstellen/)
    }
  })

  it("starts every required step at todo and the optional work-permit step as not applicable", () => {
    const state = initialChecklistState()
    expect(state).toHaveLength(7)
    expect(state.filter((item) => item.key !== "arbeitserlaubnis").every((item) => item.status === "todo")).toBe(true)
    expect(state.find((item) => item.key === "arbeitserlaubnis")?.status).toBe("not_applicable")
    expect(summarizeChecklist(state).applicable).toBe(6)
  })

  it("does not persist optional steps that are still at their default", () => {
    const persisted = persistableChecklistState(initialChecklistState())
    expect(persisted.map((item) => item.key)).toEqual(CHECKLIST_ORDER.filter((key) => key !== "arbeitserlaubnis"))
    expect(persistableChecklistState([{ key: "arbeitserlaubnis", status: "todo" }])).toHaveLength(1)
  })

  it("normalizes a partial or stale set into the full ordered list", () => {
    const partial: ChecklistItemState[] = [
      { key: "krankenkasse", status: "done" },
      // An unknown status must degrade to todo rather than hide the step.
      { key: "steuer_id", status: "nonsense" as never },
      // An unknown key must be dropped.
      { key: "bogus" as never, status: "done" },
    ]
    const normalized = normalizeChecklistState(partial)
    expect(normalized.map((item) => item.key)).toEqual([...CHECKLIST_ORDER])
    expect(normalized.find((item) => item.key === "krankenkasse")?.status).toBe("done")
    expect(normalized.find((item) => item.key === "steuer_id")?.status).toBe("todo")
    expect(normalized.find((item) => item.key === "anmeldung")?.status).toBe("todo")
    // A missing optional step must not make an existing case look unfinished.
    expect(normalized.find((item) => item.key === "arbeitserlaubnis")?.status).toBe("not_applicable")
  })

  it("counts progress over applicable steps only", () => {
    const state: ChecklistItemState[] = [
      { key: "anmeldung", status: "done" },
      { key: "arbeitserlaubnis", status: "not_applicable" },
      { key: "steuer_id", status: "done" },
      { key: "sv_nummer", status: "in_progress" },
      { key: "krankenkasse", status: "todo" },
      { key: "bankkonto", status: "todo" },
      { key: "kindergeld", status: "not_applicable" },
    ]
    const progress = summarizeChecklist(state)
    expect(progress.applicable).toBe(5)
    expect(progress.done).toBe(2)
    expect(progress.percent).toBe(40)
    expect(progress.complete).toBe(false)
    expect(progress.nextStep).toBe("sv_nummer")
  })

  it("is complete only when every applicable step is done", () => {
    const done: ChecklistItemState[] = CHECKLIST_ORDER.map((key) => ({ key, status: "done" as const }))
    expect(summarizeChecklist(done).complete).toBe(true)
    expect(summarizeChecklist(done).percent).toBe(100)

    const withOneOpen: ChecklistItemState[] = done.map((item) =>
      item.key === "bankkonto" ? { ...item, status: "todo" as const } : item,
    )
    expect(summarizeChecklist(withOneOpen).complete).toBe(false)
  })

  it("treats a worker with no children as 100% without a Kindergeld entry", () => {
    const state: ChecklistItemState[] = CHECKLIST_ORDER.map((key) => ({
      key,
      status: key === "kindergeld" ? ("not_applicable" as const) : ("done" as const),
    }))
    expect(summarizeChecklist(state).percent).toBe(100)
    expect(summarizeChecklist(state).complete).toBe(true)
  })

  it("counts blocked steps and carries the note", () => {
    const state: ChecklistItemState[] = [
      { key: "anmeldung", status: "blocked", note: "Termin fehlt" },
    ]
    const progress = summarizeChecklist(state)
    expect(progress.blocked).toBe(1)
    const view = renderChecklist(state, "de")
    expect(view.find((step) => step.key === "anmeldung")?.note).toBe("Termin fehlt")
  })

  it("renders every step in the worker's language with localized document labels", () => {
    const view = renderChecklist(initialChecklistState(), "ro")
    expect(view).toHaveLength(7)
    const anmeldung = view.find((step) => step.key === "anmeldung")
    expect(anmeldung?.label).toBe("Înregistrarea domiciliului")
    expect(anmeldung?.documents.some((doc) => /Wohnungsgeberbestätigung/.test(doc))).toBe(true)
    // The German explanation must not leak into a Romanian view.
    expect(anmeldung?.explain).toMatch(/Bürgeramt/)
    expect(anmeldung?.explain).not.toBe(checklistStep("anmeldung").explain.de)
  })

  it("renders a full checklist even when the stored state is empty", () => {
    const view = renderChecklist([], "bg")
    expect(view).toHaveLength(7)
    expect(view.filter((step) => step.key !== "arbeitserlaubnis").every((step) => step.status === "todo")).toBe(true)
  })
})

describe("checklist reminders", () => {
  it("classifies date-only deadlines against the Berlin calendar day", () => {
    const reminders = computeChecklistReminders({
      now: new Date("2026-12-31T23:30:00Z"),
      items: [
        { caseId: "case-b", stepKey: "anmeldung", status: "todo", dueDate: "2026-12-31", assigneeId: null },
        { caseId: "case-a", stepKey: "steuer_id", status: "in_progress", dueDate: "2027-01-04", assigneeId: "user-a" },
        { caseId: "case-c", stepKey: "bankkonto", status: "todo", dueDate: "2027-01-05", assigneeId: null },
      ],
    })

    expect(reminders.map(({ reason, caseId }) => [reason, caseId])).toEqual([
      ["overdue", "case-b"],
      ["due_soon", "case-a"],
    ])
  })

  it("includes missing todo steps only after more than seven days", () => {
    const reminders = computeChecklistReminders({
      now: new Date("2027-01-01T12:00:00Z"),
      items: [
        { caseId: "old", stepKey: "arbeitserlaubnis", status: "todo", dueDate: null, assigneeId: null, createdAt: "2026-12-25T11:59:59Z" },
        { caseId: "exactly-seven-days", stepKey: "steuer_id", status: "todo", dueDate: null, assigneeId: null, createdAt: "2026-12-25T12:00:00Z" },
        { caseId: "no-created-at", stepKey: "sv_nummer", status: "todo", dueDate: null, assigneeId: null },
        { caseId: "blocked", stepKey: "krankenkasse", status: "blocked", dueDate: null, assigneeId: null, createdAt: "2026-12-01T00:00:00Z" },
      ],
    })

    expect(reminders.map(({ caseId, reason }) => [caseId, reason])).toEqual([["old", "missing"]])
  })

  it("skips completed and not-applicable steps and sorts results deterministically", () => {
    const input = {
      now: new Date("2027-01-01T12:00:00Z"),
      items: [
        { caseId: "z", stepKey: "sv_nummer" as const, status: "todo" as const, dueDate: "2026-12-31", assigneeId: null },
        { caseId: "b", stepKey: "anmeldung" as const, status: "done" as const, dueDate: "2026-12-30", assigneeId: null },
        { caseId: "a", stepKey: "bankkonto" as const, status: "blocked" as const, dueDate: "2026-12-31", assigneeId: null },
        { caseId: "c", stepKey: "kindergeld" as const, status: "not_applicable" as const, dueDate: "2026-12-30", assigneeId: null },
      ],
    }

    const reminders = computeChecklistReminders(input)
    expect(reminders.map(({ caseId }) => caseId)).toEqual(["a", "z"])
    expect(computeChecklistReminders(input)).toEqual(reminders)
  })
})
