import type { NewCaseInput } from "@/lib/horizon/case/repository"
import { initialChecklistState, type ChecklistItemState, type WorkerLanguage } from "./checklist"

/**
 * Turns one worker intake into the two records the Welcome Desk keeps: a
 * HORIZON case on the canonical owner-scoped spine, and a fresh onboarding
 * checklist for that case.
 *
 * This module is pure. It decides the shape of the case and of the checklist;
 * the API route performs the two inserts. Keeping it pure means the naming and
 * the module assignment are testable without a database, and the same builder
 * backs both the employer's dashboard and any future worker self-intake.
 *
 * The case module is `unterlagen_erklaeren` — explaining documents is exactly
 * what the offer sells, and it is already in the `horizon_module` CHECK
 * constraint, so no schema change is needed to classify a worker case.
 */

export const WELCOME_DESK_CASE_MODULE = "unterlagen_erklaeren" as const

/** The worker a case is about. Only what the checklist and the case title need. */
export type WorkerIntake = {
  /** Display name of the worker, used in the case title. */
  name: string
  /** The worker's own language, for the checklist and the assistant. */
  language: WorkerLanguage
  /** Employer / Standort the worker joins, used in the case title. */
  employerName: string
}

export type EmployerCaseBundle = {
  caseInput: NewCaseInput
  checklist: ChecklistItemState[]
}

function safeTitlePart(value: string, fallback: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim()
  if (trimmed.length === 0) return fallback
  return trimmed.slice(0, 120)
}

/**
 * Builds the case input and the initial checklist for a worker.
 *
 * The title is deterministic and carries the worker and the location, so an
 * employer with many parallel onboardings can tell the cases apart in a list.
 * The UI locale is the app's default (`bg`); the worker's own language is stored
 * with the checklist, not as the case locale, because the case is run by the
 * employer's desk, not by the worker.
 */
export function buildEmployerCase(worker: WorkerIntake, options?: { deadline?: string | null }): EmployerCaseBundle {
  const workerName = safeTitlePart(worker.name, "Neue Mitarbeitende")
  const employerName = safeTitlePart(worker.employerName, "Standort")

  const caseInput: NewCaseInput = {
    title: `Welcome Desk · ${workerName} · ${employerName}`,
    module: WELCOME_DESK_CASE_MODULE,
    // `document_request` maps to the `general` module in the legacy adapter but is
    // the closest legacy intent for "we need the worker's papers"; the canonical
    // `horizon_module` above is what the app reads.
    intent: "document_request",
    uiLocale: "bg",
    conversationLocale: worker.language,
    institution: employerName,
    deadline: options?.deadline ?? null,
  }

  return { caseInput, checklist: initialChecklistState() }
}

/**
 * Whether an intake carries enough to build a case: a worker name and a
 * location. The worker's language is required too — it decides the checklist and
 * the assistant, and defaulting it silently would send the wrong language.
 */
export function isCompleteIntake(value: Partial<WorkerIntake>): value is WorkerIntake {
  return (
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    typeof value.employerName === "string" &&
    value.employerName.trim().length > 0 &&
    (value.language === "bg" || value.language === "ro" || value.language === "de")
  )
}
