/**
 * Worker readiness at a glance, and one task list across every worker.
 *
 * Pure functions over the checklist the site list already returns. They decide
 * nothing legally: "ready" only means every applicable onboarding step is
 * marked done by staff, not that the person may lawfully start work.
 */
import { isStepOverdue } from "./payroll"

export type ReadinessStep = {
  key: string
  status: string
  dueDate?: string | null
  assigneeId?: string | null
}

export type ReadinessCase = {
  id: string
  title: string
  institution: string | null
  checklist: readonly ReadinessStep[]
}

/** `risk`: something blocks or is late. `action`: open steps, none late. `ready`: all applicable steps done. */
export const READINESS_STATES = ["risk", "action", "ready"] as const
export type ReadinessState = (typeof READINESS_STATES)[number]

export type WorkerReadiness = {
  state: ReadinessState
  open: number
  overdue: number
  blocked: number
}

function isOpen(status: string): boolean {
  return status !== "done" && status !== "not_applicable"
}

export function deriveWorkerReadiness(checklist: readonly ReadinessStep[], today: string): WorkerReadiness {
  let open = 0
  let overdue = 0
  let blocked = 0
  for (const step of checklist) {
    if (!isOpen(step.status)) continue
    open += 1
    if (step.status === "blocked") blocked += 1
    if (isStepOverdue({ status: step.status, dueDate: step.dueDate ?? null }, today)) overdue += 1
  }
  const applicable = checklist.filter((step) => step.status !== "not_applicable").length
  const state: ReadinessState = blocked > 0 || overdue > 0
    ? "risk"
    : open === 0 && applicable > 0
      ? "ready"
      : "action"
  return { state, open, overdue, blocked }
}

export function countReadiness(cases: readonly ReadinessCase[], today: string): Record<ReadinessState, number> {
  const counts: Record<ReadinessState, number> = { risk: 0, action: 0, ready: 0 }
  for (const item of cases) counts[deriveWorkerReadiness(item.checklist, today).state] += 1
  return counts
}

export type TaskFilter = "all" | "mine" | "unassigned" | "overdue"
export const TASK_FILTERS: readonly TaskFilter[] = ["all", "overdue", "mine", "unassigned"]

export type WorkerTask = {
  id: string
  caseId: string
  caseTitle: string
  institution: string | null
  stepKey: string
  status: string
  dueDate: string | null
  assigneeId: string | null
  overdue: boolean
}

/**
 * Every open step of every worker. Order: overdue first, then blocked, then by
 * due date (earliest first), undated last; ties by worker and step so the list
 * does not jump between reloads.
 */
export function buildTaskList(
  cases: readonly ReadinessCase[],
  today: string,
  filter: TaskFilter = "all",
  viewerId: string | null = null,
): WorkerTask[] {
  const tasks: WorkerTask[] = []
  for (const item of cases) {
    for (const step of item.checklist) {
      if (!isOpen(step.status)) continue
      const dueDate = step.dueDate ?? null
      const assigneeId = step.assigneeId ?? null
      const overdue = isStepOverdue({ status: step.status, dueDate }, today)
      if (filter === "overdue" && !overdue) continue
      if (filter === "unassigned" && assigneeId !== null) continue
      if (filter === "mine" && (viewerId === null || assigneeId !== viewerId)) continue
      tasks.push({
        id: `${item.id}:${step.key}`,
        caseId: item.id,
        caseTitle: item.title,
        institution: item.institution,
        stepKey: step.key,
        status: step.status,
        dueDate,
        assigneeId,
        overdue,
      })
    }
  }
  const rank = (task: WorkerTask) => (task.overdue ? 0 : task.status === "blocked" ? 1 : 2)
  return tasks.sort((a, b) =>
    rank(a) - rank(b)
    || (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31")
    || a.caseTitle.localeCompare(b.caseTitle)
    || a.stepKey.localeCompare(b.stepKey))
}
