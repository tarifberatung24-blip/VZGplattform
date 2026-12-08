import { normalizeChecklistState, type ChecklistItemState, type ChecklistStepKey } from "./checklist"

/**
 * Payroll-ready derivation for the Welcome Desk checklist.
 *
 * Pure and deterministic: no I/O, no AI, no automatic stage change. The result
 * only enables the human "hand off to payroll" action; a person still decides.
 *
 * Rule (administrative completeness, never tax or social-security advice):
 * - Steuer-ID, SV-Nummer, Krankenkasse and Bankkonto must be `done`; payroll
 *   cannot run without them.
 * - Anmeldung must be `done` or `not_applicable` (for example an existing
 *   resident who is already registered).
 * - Kindergeld is referral-only and never gates payroll.
 * - Any `blocked` gating step keeps the case not ready.
 *
 * Identifier values (Steuer-ID, SV-Nummer, IBAN) are never stored or derived
 * here; only the step status is used.
 */
export const PAYROLL_REQUIRED_STEPS = ["anmeldung", "steuer_id", "sv_nummer", "krankenkasse", "bankkonto"] as const satisfies readonly ChecklistStepKey[]
export type PayrollRequiredStep = (typeof PAYROLL_REQUIRED_STEPS)[number]

const NOT_APPLICABLE_ALLOWED: ReadonlySet<ChecklistStepKey> = new Set(["anmeldung"])

/** Fact key for the one-time handoff record on `public.extracted_facts`. */
export const PAYROLL_HANDOFF_FACT_KEY = "welcome_desk_payroll_handoff"

/** Case ids are normalized to lower case so `ABC…` and `abc…` share one key. */
export function payrollHandoffIdempotencyKey(caseId: string): string {
  return `welcome-desk-payroll-handoff:${caseId.toLowerCase()}`
}

export type PayrollReadiness = {
  ready: boolean
  /** Gating steps that are not yet satisfied, in canonical order. */
  missing: PayrollRequiredStep[]
  /** Gating steps currently `blocked`. */
  blocked: PayrollRequiredStep[]
}

export function derivePayrollReadiness(items: readonly ChecklistItemState[]): PayrollReadiness {
  const byKey = new Map(normalizeChecklistState(items).map((item) => [item.key, item.status]))
  const missing: PayrollRequiredStep[] = []
  const blocked: PayrollRequiredStep[] = []
  for (const key of PAYROLL_REQUIRED_STEPS) {
    const status = byKey.get(key) ?? "todo"
    if (status === "blocked") blocked.push(key)
    const satisfied = status === "done" || (status === "not_applicable" && NOT_APPLICABLE_ALLOWED.has(key))
    if (!satisfied) missing.push(key)
  }
  return { ready: missing.length === 0, missing, blocked }
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Accepts a calendar date `YYYY-MM-DD` (real date, years 2000–2100). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false
  const match = DATE_RE.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  if (year < 2000 || year > 2100) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** Today in Europe/Berlin as `YYYY-MM-DD`; deadlines are German calendar dates. */
export function berlinToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}

/** A step is overdue when its due date has passed and it is not done or not applicable. */
export function isStepOverdue(step: { status: string; dueDate: string | null }, today: string): boolean {
  if (!step.dueDate || !isIsoDate(step.dueDate)) return false
  if (step.status === "done" || step.status === "not_applicable") return false
  return step.dueDate < today
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ChecklistMetaPatch = { dueDate?: string | null; assigneeId?: string | null }

/**
 * Parses the optional due-date / assignee part of a checklist PATCH body.
 * Absent keys stay unchanged, `null` clears, anything else must be a real
 * `YYYY-MM-DD` date or a UUID. Returns `null` for an invalid value.
 */
export function parseChecklistMetaPatch(body: Record<string, unknown>): ChecklistMetaPatch | null {
  const patch: ChecklistMetaPatch = {}
  if ("dueDate" in body) {
    if (body.dueDate === null) patch.dueDate = null
    else if (isIsoDate(body.dueDate)) patch.dueDate = body.dueDate
    else return null
  }
  if ("assigneeId" in body) {
    if (body.assigneeId === null) patch.assigneeId = null
    else if (typeof body.assigneeId === "string" && UUID_RE.test(body.assigneeId)) patch.assigneeId = body.assigneeId.toLowerCase()
    else return null
  }
  return patch
}
