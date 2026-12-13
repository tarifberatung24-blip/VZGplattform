"use client"

import { AlertTriangle, CircleCheck, Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { stepShortLabel } from "@/lib/welcome-desk/pilot-copy"
import type { ReadinessCopy } from "@/lib/welcome-desk/readiness-copy"
import {
  READINESS_STATES,
  TASK_FILTERS,
  type ReadinessState,
  type TaskFilter,
  type WorkerTask,
} from "@/lib/welcome-desk/worker-readiness"
import { displayName } from "./types"

const STATE_STYLES: Record<ReadinessState, string> = {
  risk: "bg-red-50 text-red-700",
  action: "bg-amber-50 text-amber-700",
  ready: "bg-emerald-50 text-emerald-700",
}

const STATE_ICONS: Record<ReadinessState, typeof Clock> = {
  risk: AlertTriangle,
  action: Clock,
  ready: CircleCheck,
}

/** State is carried by text and icon, never by color alone. */
export function ReadinessBadge({ state, copy }: { state: ReadinessState; copy: ReadinessCopy }) {
  const Icon = STATE_ICONS[state]
  return (
    <span className={cn("inline-flex h-6 w-fit items-center gap-1 rounded-full px-2 text-[11px] font-medium", STATE_STYLES[state])}>
      <Icon className="size-3.5" aria-hidden="true" />
      {copy.states[state]}
    </span>
  )
}

/** Three counters that double as a filter for the worker list. */
export function ReadinessSummary({
  copy,
  counts,
  active,
  onChange,
}: {
  copy: ReadinessCopy
  counts: Record<ReadinessState, number>
  active: ReadinessState | null
  onChange: (state: ReadinessState | null) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {READINESS_STATES.map((state) => {
        const Icon = STATE_ICONS[state]
        const selected = active === state
        return (
          <button
            key={state}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(selected ? null : state)}
            className={cn(
              "flex min-h-11 items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400",
              selected ? "border-slate-900" : "border-slate-200",
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", STATE_STYLES[state])}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">{copy.states[state]}</span>
                <span className="block truncate text-xs text-slate-500">{copy.stateHint[state]}</span>
              </span>
            </span>
            <span className="text-2xl font-semibold tabular-nums text-slate-900">{counts[state]}</span>
          </button>
        )
      })}
    </div>
  )
}

const dateFormats = {
  bg: new Intl.DateTimeFormat("bg-BG", { dateStyle: "medium", timeZone: "UTC" }),
  de: new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "UTC" }),
}

function formatDue(value: string, locale: string): string {
  const parsed = Date.parse(`${value}T00:00:00Z`)
  if (!Number.isFinite(parsed)) return value
  return (locale === "bg" ? dateFormats.bg : dateFormats.de).format(parsed)
}

/** One list of every open onboarding step across all workers. */
export function ManagerTasks({
  copy,
  locale,
  tasks,
  filter,
  viewerId,
  onFilterChange,
  onOpenCase,
}: {
  copy: ReadinessCopy
  locale: string
  tasks: WorkerTask[]
  filter: TaskFilter
  viewerId: string | null
  onFilterChange: (filter: TaskFilter) => void
  onOpenCase: (caseId: string) => void
}) {
  const labels = stepShortLabel[locale === "bg" ? "bg" : "de"] ?? stepShortLabel.de
  const owner = (assigneeId: string | null) =>
    assigneeId === null ? copy.unassigned : assigneeId === viewerId ? copy.me : copy.assigned

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={copy.tabTasks}>
        {TASK_FILTERS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => onFilterChange(key)}
            className={cn(
              "min-h-9 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400",
              filter === key ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            {copy.filters[key]}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[minmax(10rem,1.4fr)_minmax(8rem,1fr)_minmax(7rem,0.8fr)_minmax(6rem,0.7fr)] gap-x-3 border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:grid">
          <span>{copy.columnWorker}</span>
          <span>{copy.columnStep}</span>
          <span>{copy.columnDue}</span>
          <span>{copy.columnOwner}</span>
        </div>
        {tasks.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">{copy.noTasks}</p>
        ) : (
          <ul>
            {tasks.map((task) => (
              <li key={task.id} className="border-b border-slate-50 last:border-b-0">
                <button
                  type="button"
                  onClick={() => onOpenCase(task.caseId)}
                  className="grid min-h-11 w-full grid-cols-2 items-center gap-x-3 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 sm:grid-cols-[minmax(10rem,1.4fr)_minmax(8rem,1fr)_minmax(7rem,0.8fr)_minmax(6rem,0.7fr)]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-900">{displayName(task.caseTitle)}</span>
                    {task.institution ? <span className="block truncate text-xs text-slate-500">{task.institution}</span> : null}
                  </span>
                  <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-slate-700">
                    <span className="truncate">{labels[task.stepKey] ?? task.stepKey}</span>
                    {task.status === "blocked" ? (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">{copy.blocked}</span>
                    ) : null}
                  </span>
                  <span className={cn("flex items-center gap-1 text-xs tabular-nums", task.overdue ? "font-semibold text-red-700" : "text-slate-600")}>
                    {task.overdue ? <AlertTriangle className="size-3.5" aria-hidden="true" /> : null}
                    {task.dueDate ? formatDue(task.dueDate, locale) : copy.noDue}
                    {task.overdue ? <span className="sr-only">{copy.overdue}</span> : null}
                  </span>
                  <span className="truncate text-xs text-slate-600">{owner(task.assigneeId)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
