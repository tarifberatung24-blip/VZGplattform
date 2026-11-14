import { describe, expect, it } from "vitest"
import {
  CHECKLIST_ORDER,
  CHECKLIST_STEP_KEYS,
  checklistStep,
  initialChecklistState,
  normalizeChecklistState,
  renderChecklist,
  summarizeChecklist,
  type ChecklistItemState,
} from "./checklist"

describe("welcome desk checklist", () => {
  it("lists the six administrative steps in a fixed order", () => {
    expect(CHECKLIST_STEP_KEYS).toEqual([
      "anmeldung",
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

  it("starts every step at todo", () => {
    const state = initialChecklistState()
    expect(state).toHaveLength(6)
    expect(state.every((item) => item.status === "todo")).toBe(true)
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
  })

  it("counts progress over applicable steps only", () => {
    const state: ChecklistItemState[] = [
      { key: "anmeldung", status: "done" },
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
    expect(view).toHaveLength(6)
    const anmeldung = view.find((step) => step.key === "anmeldung")
    expect(anmeldung?.label).toBe("Înregistrarea domiciliului")
    expect(anmeldung?.documents.some((doc) => /Wohnungsgeberbestätigung/.test(doc))).toBe(true)
    // The German explanation must not leak into a Romanian view.
    expect(anmeldung?.explain).toMatch(/Bürgeramt/)
    expect(anmeldung?.explain).not.toBe(checklistStep("anmeldung").explain.de)
  })

  it("renders a full checklist even when the stored state is empty", () => {
    const view = renderChecklist([], "bg")
    expect(view).toHaveLength(6)
    expect(view.every((step) => step.status === "todo")).toBe(true)
  })
})
