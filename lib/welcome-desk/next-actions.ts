import { berlinDateOnly } from "./deadline-rules"

export type NextActionRole = "owner" | "admin" | "member" | "worker"

export type NextActionCopyKey =
  | "pendingDecision"
  | "overdueStep"
  | "unassignedOverdueStep"
  | "unverifiedDocument"
  | "assignedStepOverdue"
  | "assignedStepDueSoon"
  | "unreadNotification"
  | "openStep"
  | "openDocument"

export type NextAction = {
  id: string
  priority: 1 | 2 | 3
  kind: NextActionCopyKey
  caseId?: string
  href: string
  copyKey: NextActionCopyKey
}

export type NextActionChecklistItem = {
  id: string
  caseId: string
  ownerId: string
  stepKey: string
  status: string
  dueAt: string | null
  assigneeId: string | null
}

export type NextActionNotification = {
  id: string
  readAt: string | null
}

export type NextActionDecision = {
  id: string
  candidateId: string
  createdAt: string
}

export type NextActionDocument = {
  id: string
  ownerId: string
  caseId: string | null
  candidateId: string | null
  createdAt: string
}

type RankedAction = { action: NextAction; dueAt: string | null }

const DAY_MS = 24 * 60 * 60 * 1000

function isOpen(status: string): boolean {
  return status !== "done" && status !== "not_applicable"
}

function dueTime(value: string | null): number | null {
  if (!value) return null
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** Midnight (as a UTC date-only timestamp) of today's calendar date in Europe/Berlin. */
function berlinTodayMs(nowMs: number): number {
  return Date.parse(`${berlinDateOnly(new Date(nowMs))}T00:00:00.000Z`)
}

function isOverdue(value: string, nowMs: number): boolean {
  const due = dueTime(value)
  if (due === null) return false
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  return due < (dateOnly ? berlinTodayMs(nowMs) : nowMs)
}

function isOverdueOrDueSoon(value: string, nowMs: number): boolean {
  const due = dueTime(value)
  if (due === null) return false
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  if (!dateOnly) return due <= nowMs + 7 * DAY_MS
  return due <= berlinTodayMs(nowMs) + 7 * DAY_MS
}

function sortAndLimit(actions: RankedAction[]): NextAction[] {
  return actions
    .sort((a, b) => a.action.priority - b.action.priority
      || (dueTime(a.dueAt) ?? Number.MAX_SAFE_INTEGER) - (dueTime(b.dueAt) ?? Number.MAX_SAFE_INTEGER)
      || a.action.id.localeCompare(b.action.id))
    .slice(0, 7)
    .map(({ action }) => action)
}

function action(input: NextAction, dueAt: string | null = null): RankedAction {
  return { action: input, dueAt }
}

function stepHref(): string {
  return "/welcome-desk/standort?view=people"
}

export function buildNextActions(input: {
  role: NextActionRole
  userId: string
  items: readonly NextActionChecklistItem[] | null
  notifications: readonly NextActionNotification[] | null
  pendingDecisions: readonly NextActionDecision[] | null
  unverifiedDocs: readonly NextActionDocument[] | null
  now: string
}): NextAction[] {
  const requiredSources =
    input.role === "owner" || input.role === "admin"
      ? [input.items, input.pendingDecisions, input.unverifiedDocs]
      : input.role === "member"
        ? [input.items, input.notifications]
        : [input.items, input.unverifiedDocs]
  if (requiredSources.some((source) => source === null)) return []

  const nowMs = Date.parse(input.now)
  if (!Number.isFinite(nowMs)) return []
  const actions: RankedAction[] = []
  const items = input.items ?? []
  const notifications = input.notifications ?? []
  const decisions = input.pendingDecisions ?? []
  const documents = input.unverifiedDocs ?? []

  if (input.role === "owner" || input.role === "admin") {
    for (const decision of decisions) {
      actions.push(action({
        id: `decision:${decision.id}`,
        priority: 1,
        kind: "pendingDecision",
        href: "/welcome-desk/standort?view=hiring",
        copyKey: "pendingDecision",
      }, decision.createdAt))
    }
    for (const item of items) {
      const due = dueTime(item.dueAt)
      if (!isOpen(item.status) || due === null || item.dueAt === null || !isOverdue(item.dueAt, nowMs)) continue
      const unassigned = item.assigneeId === null
      actions.push(action({
        id: `${unassigned ? "unassigned" : "overdue"}:${item.id}`,
        priority: unassigned ? 1 : 2,
        kind: unassigned ? "unassignedOverdueStep" : "overdueStep",
        caseId: item.caseId,
        href: stepHref(),
        copyKey: unassigned ? "unassignedOverdueStep" : "overdueStep",
      }, item.dueAt))
    }
    for (const document of documents) {
      actions.push(action({
        id: `document:${document.id}`,
        priority: 2,
        kind: "unverifiedDocument",
        href: "/welcome-desk/standort?view=hiring",
        copyKey: "unverifiedDocument",
      }, document.createdAt))
    }
  } else if (input.role === "member") {
    for (const item of items) {
      if (item.assigneeId !== input.userId || !isOpen(item.status) || item.dueAt === null || !isOverdueOrDueSoon(item.dueAt, nowMs)) continue
      const overdue = isOverdue(item.dueAt, nowMs)
      actions.push(action({
        id: `assigned:${item.id}`,
        priority: overdue ? 1 : 2,
        kind: overdue ? "assignedStepOverdue" : "assignedStepDueSoon",
        caseId: item.caseId,
        href: stepHref(),
        copyKey: overdue ? "assignedStepOverdue" : "assignedStepDueSoon",
      }, item.dueAt))
    }
    for (const notification of notifications) {
      if (notification.readAt !== null) continue
      actions.push(action({
        id: `notification:${notification.id}`,
        priority: 3,
        kind: "unreadNotification",
        href: "/welcome-desk/standort?view=live",
        copyKey: "unreadNotification",
      }))
    }
  } else {
    for (const item of items) {
      if (item.ownerId !== input.userId || !isOpen(item.status)) continue
      actions.push(action({
        id: `step:${item.id}`,
        priority: 1,
        kind: "openStep",
        caseId: item.caseId,
        href: `/guide/${encodeURIComponent(item.caseId)}`,
        copyKey: "openStep",
      }, item.dueAt))
    }
    for (const document of documents) {
      if (document.ownerId !== input.userId || !document.caseId) continue
      actions.push(action({
        id: `document:${document.id}`,
        priority: 2,
        kind: "openDocument",
        caseId: document.caseId,
        href: `/guide/${encodeURIComponent(document.caseId)}`,
        copyKey: "openDocument",
      }, document.createdAt))
    }
  }

  return sortAndLimit(actions)
}
