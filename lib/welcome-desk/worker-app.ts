/**
 * Worker app (PWA on the invite link): tabs, home summary and notification feed.
 *
 * Pure: the page loads the data (scoped to the invite's case) and these
 * functions decide what the worker sees first. No new table: notifications are
 * derived from trainings, deadlines, checklist steps and manager messages, so
 * they are always in sync with the source records.
 */

export const WORKER_TABS = ["home", "documents", "trainings", "chat", "conditions", "notifications"] as const
export type WorkerTab = (typeof WORKER_TABS)[number]

export function parseWorkerTab(value: unknown): WorkerTab {
  return typeof value === "string" && (WORKER_TABS as readonly string[]).includes(value) ? (value as WorkerTab) : "home"
}

/** `readConfirm`: company rules, listed on the Conditions tab instead of Trainings. */
export type FeedTraining = { assignmentId: string; title: string; status: "open" | "passed" | "failed"; dueDate: string | null; readConfirm?: boolean }
export type FeedDeadline = { kind: string; dueDate: string; status: "open" | "done" | "dismissed" }
export type FeedMessage = { id: string; senderRole: "manager" | "worker"; createdAt: string }
export type FeedStep = { key: string; status: string; referralOnly?: boolean }

export type FeedItem =
  | { kind: "training_due"; id: string; title: string; dueDate: string | null; overdue: boolean; tab: "trainings" }
  | { kind: "rule_due"; id: string; title: string; dueDate: string | null; overdue: boolean; tab: "conditions" }
  | { kind: "deadline"; id: string; deadlineKind: string; dueDate: string; overdue: boolean; tab: "conditions" }
  | { kind: "message"; id: string; createdAt: string; tab: "chat" }
  | { kind: "documents_missing"; id: string; count: number; tab: "documents" }
  | { kind: "receipts_pending"; id: string; count: number; tab: "documents" }

/** Deadlines within this many days are shown to the worker. */
export const DEADLINE_HORIZON_DAYS = 60

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

/**
 * Notifications, most urgent first: overdue items, then by date. A manager
 * message counts until the worker answered (a later worker message).
 */
export function buildWorkerFeed(input: {
  trainings: readonly FeedTraining[]
  deadlines: readonly FeedDeadline[]
  messages: readonly FeedMessage[]
  steps: readonly FeedStep[]
  /** Documents the employer shared that still wait for the worker's receipt confirmation. */
  pendingReceipts?: number
  today?: string
}): FeedItem[] {
  const today = input.today ?? new Date().toISOString().slice(0, 10)
  const horizon = addDays(today, DEADLINE_HORIZON_DAYS)
  const items: Array<{ item: FeedItem; sort: string; urgent: boolean }> = []

  for (const training of input.trainings) {
    if (training.status !== "open") continue
    const overdue = Boolean(training.dueDate && training.dueDate < today)
    const item: FeedItem = training.readConfirm
      ? { kind: "rule_due", id: training.assignmentId, title: training.title, dueDate: training.dueDate, overdue, tab: "conditions" }
      : { kind: "training_due", id: training.assignmentId, title: training.title, dueDate: training.dueDate, overdue, tab: "trainings" }
    items.push({ item, sort: training.dueDate ?? "9999-12-31", urgent: overdue })
  }

  for (const deadline of input.deadlines) {
    if (deadline.status !== "open" || deadline.dueDate > horizon) continue
    const overdue = deadline.dueDate < today
    items.push({ item: { kind: "deadline", id: `${deadline.kind}:${deadline.dueDate}`, deadlineKind: deadline.kind, dueDate: deadline.dueDate, overdue, tab: "conditions" }, sort: deadline.dueDate, urgent: overdue })
  }

  const sorted = [...input.messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const lastWorker = [...sorted].reverse().find((message) => message.senderRole === "worker")
  const unanswered = sorted.filter((message) => message.senderRole === "manager" && (!lastWorker || message.createdAt > lastWorker.createdAt))
  const latest = unanswered.at(-1)
  if (latest) items.push({ item: { kind: "message", id: latest.id, createdAt: latest.createdAt, tab: "chat" }, sort: latest.createdAt.slice(0, 10), urgent: true })

  if ((input.pendingReceipts ?? 0) > 0) items.push({ item: { kind: "receipts_pending", id: "receipts", count: input.pendingReceipts ?? 0, tab: "documents" }, sort: "9999-12-29", urgent: false })

  const missing = input.steps.filter((step) => !step.referralOnly && (step.status === "todo" || step.status === "blocked")).length
  if (missing > 0) items.push({ item: { kind: "documents_missing", id: "documents", count: missing, tab: "documents" }, sort: "9999-12-30", urgent: false })

  return items
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.sort.localeCompare(b.sort))
    .map((entry) => entry.item)
}

/** Counts shown as badges on the bottom navigation. */
export function workerBadges(feed: readonly FeedItem[]): Partial<Record<WorkerTab, number>> {
  const badges: Partial<Record<WorkerTab, number>> = {}
  for (const item of feed) {
    if (item.kind === "documents_missing") badges.documents = item.count
    else badges[item.tab] = (badges[item.tab] ?? 0) + 1
  }
  if (feed.length > 0) badges.notifications = feed.length
  return badges
}
