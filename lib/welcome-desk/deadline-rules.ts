/**
 * Administrative reminders only; verify the current legal basis with counsel
 * before presenting these offsets as a rule (RDG).
 */
export const DEADLINE_RULES = {
  DEADLINE_KINDS: ["work_permit", "a1", "contract_end", "equal_pay", "hud"],
  REMINDER_WINDOWS_DAYS: [90, 30, 7],
  EQUAL_PAY_MONTHS: 9,
  HUD_MONTHS: 18,
} as const

export const DEADLINE_KINDS = DEADLINE_RULES.DEADLINE_KINDS
export const REMINDER_WINDOWS_DAYS = DEADLINE_RULES.REMINDER_WINDOWS_DAYS

export type DeadlineKind = (typeof DEADLINE_KINDS)[number]
export type DerivedDeadlineKind = "equal_pay" | "hud"
export type DeadlineClassification = "overdue" | "due_7" | "due_30" | "due_90" | "ok"

export type DerivedDeadline = {
  kind: DerivedDeadlineKind
  dueDate: string
}

function parseDateOnly(dateIso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso)
  if (!match) throw new RangeError("Expected a date-only value in YYYY-MM-DD format")

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new RangeError("Invalid date-only value")
  }

  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, month - 1, day)
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new RangeError("Invalid date-only value")
  }
  return date
}

function formatDateOnly(date: Date): string {
  const year = date.getUTCFullYear()
  if (year < 1 || year > 9999) throw new RangeError("Calculated date is outside the supported range")
  return `${String(year).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`
}

export function addCalendarMonths(dateIso: string, months: number): string {
  if (!Number.isInteger(months)) throw new RangeError("Month offset must be an integer")
  const date = parseDateOnly(dateIso)
  const monthIndex = date.getUTCFullYear() * 12 + date.getUTCMonth() + months
  const targetYear = Math.floor(monthIndex / 12)
  const targetMonth = monthIndex % 12

  const lastDayOfMonth = new Date(0)
  lastDayOfMonth.setUTCHours(0, 0, 0, 0)
  lastDayOfMonth.setUTCFullYear(targetYear, targetMonth + 1, 0)
  const targetDay = Math.min(date.getUTCDate(), lastDayOfMonth.getUTCDate())

  const result = new Date(0)
  result.setUTCHours(0, 0, 0, 0)
  result.setUTCFullYear(targetYear, targetMonth, targetDay)
  return formatDateOnly(result)
}

export function deriveFromAssignmentStart(startIso: string | null | undefined): DerivedDeadline[] {
  if (!startIso) return []
  return [
    { kind: "equal_pay", dueDate: addCalendarMonths(startIso, DEADLINE_RULES.EQUAL_PAY_MONTHS) },
    { kind: "hud", dueDate: addCalendarMonths(startIso, DEADLINE_RULES.HUD_MONTHS) },
  ]
}

/** Today's calendar date in Europe/Berlin as `YYYY-MM-DD`; German deadlines are Berlin dates. */
export function berlinDateOnly(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}

export function classifyDeadline(dueIso: string, now: Date = new Date()): DeadlineClassification {
  const dueDate = parseDateOnly(dueIso)
  if (Number.isNaN(now.getTime())) throw new RangeError("Expected a valid current date")
  const today = parseDateOnly(berlinDateOnly(now))
  const daysUntilDue = (dueDate.getTime() - today.getTime()) / 86_400_000

  if (daysUntilDue < 0) return "overdue"
  if (daysUntilDue <= DEADLINE_RULES.REMINDER_WINDOWS_DAYS[2]) return "due_7"
  if (daysUntilDue <= DEADLINE_RULES.REMINDER_WINDOWS_DAYS[1]) return "due_30"
  if (daysUntilDue <= DEADLINE_RULES.REMINDER_WINDOWS_DAYS[0]) return "due_90"
  return "ok"
}
