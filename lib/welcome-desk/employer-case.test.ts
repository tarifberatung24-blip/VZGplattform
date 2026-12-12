import { describe, expect, it } from "vitest"
import { CASE_MODULES } from "@/lib/horizon/case/contract"
import { buildEmployerCase, isCompleteIntake, WELCOME_DESK_CASE_MODULE } from "./employer-case"
import { CHECKLIST_ORDER } from "./checklist"

describe("welcome desk employer case builder", () => {
  it("uses a module that already exists in the case vocabulary", () => {
    // No schema change: a worker case is classified with an existing module.
    expect(CASE_MODULES).toContain(WELCOME_DESK_CASE_MODULE)
  })

  it("builds a case title that carries the worker and the location", () => {
    const { caseInput } = buildEmployerCase({ name: "Anna Petrova", language: "bg", employerName: "WWL-flex" })
    expect(caseInput.title).toBe("Welcome Desk · Anna Petrova · WWL-flex")
    expect(caseInput.institution).toBe("WWL-flex")
  })

  it("stores the worker's language as the conversation locale", () => {
    for (const language of ["bg", "ro", "de"] as const) {
      const { caseInput } = buildEmployerCase({ name: "X", language, employerName: "Y" })
      expect(caseInput.conversationLocale, language).toBe(language)
    }
  })

  it("starts the case with the full checklist, the optional work-permit step not applicable", () => {
    const { checklist } = buildEmployerCase({ name: "Anna", language: "ro", employerName: "Site" })
    expect(checklist.map((item) => item.key)).toEqual([...CHECKLIST_ORDER])
    for (const item of checklist) {
      expect(item.status, item.key).toBe(item.key === "arbeitserlaubnis" ? "not_applicable" : "todo")
    }
  })

  it("collapses whitespace and trims a long name", () => {
    const { caseInput } = buildEmployerCase({ name: "  Anna   Petrova  ", language: "bg", employerName: "Site" })
    expect(caseInput.title).toContain("Anna Petrova")
  })

  it("falls back to a readable placeholder when a name is blank", () => {
    const { caseInput } = buildEmployerCase({ name: "   ", language: "bg", employerName: "  " })
    expect(caseInput.title).toContain("Neue Mitarbeitende")
    expect(caseInput.title).toContain("Standort")
  })

  it("passes a deadline through when given", () => {
    const { caseInput } = buildEmployerCase(
      { name: "Anna", language: "bg", employerName: "Site" },
      { deadline: "2026-12-01" },
    )
    expect(caseInput.deadline).toBe("2026-12-01")
  })

  it("accepts a complete intake and rejects an incomplete one", () => {
    expect(isCompleteIntake({ name: "Anna", language: "bg", employerName: "Site" })).toBe(true)
    expect(isCompleteIntake({ name: "", language: "bg", employerName: "Site" })).toBe(false)
    expect(isCompleteIntake({ name: "Anna", language: "bg", employerName: "" })).toBe(false)
    expect(isCompleteIntake({ name: "Anna", language: undefined, employerName: "Site" })).toBe(false)
    expect(isCompleteIntake({ name: "Anna", language: "fr" as never, employerName: "Site" })).toBe(false)
  })
})
