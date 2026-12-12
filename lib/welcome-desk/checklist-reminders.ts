import type { ChecklistStatus, ChecklistStepKey } from "./checklist"
import { berlinToday, isIsoDate } from "./payroll"

export type ChecklistReminderInput = {
  caseId: string
  stepKey: ChecklistStepKey
  status: ChecklistStatus
  dueDate: string | null
  assigneeId: string | null
  createdAt?: string | null
}

export type ChecklistReminderReason = "overdue" | "due_soon" | "missing"

export type ChecklistReminder = ChecklistReminderInput & {
  reason: ChecklistReminderReason
}

const DAY_MS = 24 * 60 * 60 * 1000
const REMINDER_PRIORITY: Record<ChecklistReminderReason, number> = {
  overdue: 0,
  due_soon: 1,
  missing: 2,
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number)
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10)
}

function createdAtTimestamp(value: string): number | null {
  if (isIsoDate(value)) return Date.parse(`${value}T00:00:00.000Z`)
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return null
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? timestamp : null
}

function compareReminders(left: ChecklistReminder, right: ChecklistReminder): number {
  const priority = REMINDER_PRIORITY[left.reason] - REMINDER_PRIORITY[right.reason]
  if (priority !== 0) return priority

  const dueDate = compareText(left.dueDate ?? "9999-12-31", right.dueDate ?? "9999-12-31")
  if (dueDate !== 0) return dueDate
  const caseId = compareText(left.caseId, right.caseId)
  if (caseId !== 0) return caseId
  const stepKey = compareText(left.stepKey, right.stepKey)
  if (stepKey !== 0) return stepKey
  return compareText(left.assigneeId ?? "", right.assigneeId ?? "")
}

export function computeChecklistReminders({
  items,
  now,
}: {
  items: readonly ChecklistReminderInput[]
  now: Date
}): ChecklistReminder[] {
  const nowTimestamp = now.getTime()
  if (!Number.isFinite(nowTimestamp)) throw new RangeError("now must be a valid date")

  const today = berlinToday(now)
  const dueSoonThrough = addDays(today, 3)
  const missingBefore = nowTimestamp - 7 * DAY_MS
  const reminders: ChecklistReminder[] = []

  for (const item of items) {
    if (item.status === "done" || item.status === "not_applicable") continue

    if (item.dueDate !== null) {
      if (!isIsoDate(item.dueDate)) continue
      if (item.dueDate < today) {
        reminders.push({ ...item, reason: "overdue" })
      } else if (item.dueDate <= dueSoonThrough) {
        reminders.push({ ...item, reason: "due_soon" })
      }
      continue
    }

    if (item.status !== "todo" || !item.createdAt) continue
    const createdAt = createdAtTimestamp(item.createdAt)
    if (createdAt !== null && createdAt < missingBefore) {
      reminders.push({ ...item, reason: "missing" })
    }
  }

  return reminders.sort(compareReminders)
}
