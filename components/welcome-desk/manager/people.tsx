"use client"

import { useMemo, useState } from "react"
import { Check, Link2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { stepShortLabel } from "@/lib/welcome-desk/pilot-copy"
import { readinessCopyFor } from "@/lib/welcome-desk/readiness-copy"
import { berlinToday } from "@/lib/welcome-desk/payroll"
import {
  buildTaskList,
  countReadiness,
  deriveWorkerReadiness,
  type ReadinessState,
  type TaskFilter,
} from "@/lib/welcome-desk/worker-readiness"
import { ManagerTasks, ReadinessBadge, ReadinessSummary } from "./readiness"
import { PILL_STYLES, displayName, type ChecklistStatus, type ManagerCopy, type SiteCase } from "./types"

const GRID =
  "grid grid-cols-[minmax(10rem,1.3fr)_minmax(7.5rem,auto)_minmax(7rem,0.9fr)_3.5rem_repeat(6,minmax(4.75rem,auto))_minmax(7.5rem,auto)] items-center gap-x-3"

export function ManagerPeople({
  copy,
  locale,
  cases,
  query,
  copiedId,
  viewerId = null,
  onOpenCase,
  onCycleStatus,
  onCopyInvite,
  onNewLink,
}: {
  copy: ManagerCopy
  locale: string
  cases: SiteCase[]
  query: string
  copiedId: string | null
  /** The signed-in staff member, for the "mine" task filter. */
  viewerId?: string | null
  onOpenCase: (caseId: string) => void
  onCycleStatus: (caseId: string, stepKey: string, status: ChecklistStatus) => void
  onCopyInvite: (caseId: string) => void
  onNewLink: (caseId: string) => void
}) {
  const lang = locale === "bg" ? "bg" : "de"
  const shortLabels = stepShortLabel[lang] ?? stepShortLabel.de
  const stepKeys = Object.keys(shortLabels)
  const term = query.trim().toLowerCase()
  const readiness = readinessCopyFor(locale)
  const [tab, setTab] = useState<"workers" | "tasks">("workers")
  const [stateFilter, setStateFilter] = useState<ReadinessState | null>(null)
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all")
  const today = berlinToday()
  const matching = cases.filter(
    (item) => !term
      || displayName(item.title).toLowerCase().includes(term)
      || (item.institution ?? "").toLowerCase().includes(term),
  )
  const states = useMemo(
    () => new Map(matching.map((item) => [item.id, deriveWorkerReadiness(item.checklist, today).state])),
    [matching, today],
  )
  const counts = countReadiness(matching, today)
  const visible = stateFilter ? matching.filter((item) => states.get(item.id) === stateFilter) : matching
  const tasks = buildTaskList(matching, today, taskFilter, viewerId)

  return (
    <div className="space-y-4">
      <ReadinessSummary copy={readiness} counts={counts} active={stateFilter} onChange={(state) => { setStateFilter(state); setTab("workers") }} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-lg border border-slate-200 bg-white p-0.5" role="tablist" aria-label={copy.title}>
          {(["workers", "tasks"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                "min-h-9 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400",
                tab === key ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900",
              )}
            >
              {key === "workers" ? readiness.tabWorkers : `${readiness.tabTasks} (${buildTaskList(matching, today).length})`}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">{readiness.readyNote}</p>
      </div>

      {tab === "tasks" ? (
        <ManagerTasks
          copy={readiness}
          locale={locale}
          tasks={tasks}
          filter={taskFilter}
          viewerId={viewerId}
          onFilterChange={setTaskFilter}
          onOpenCase={onOpenCase}
        />
      ) : (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <div className={cn(GRID, "border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400")}>
        <span>{copy.name}</span>
        <span>{readiness.status}</span>
        <span>{copy.site}</span>
        <span>{copy.language}</span>
        {stepKeys.map((key) => (
          <span key={key} className="truncate">{shortLabels[key] ?? key}</span>
        ))}
        <span className="text-right">{copy.copyLink}</span>
      </div>

      {visible.length === 0 ? (
        <p className="p-10 text-center text-sm text-slate-500">{stateFilter ? readiness.noWorkers : copy.empty}</p>
      ) : (
        visible.map((item) => (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpenCase(item.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") onOpenCase(item.id)
            }}
            className={cn(GRID, "cursor-pointer border-b border-slate-50 px-4 py-3 transition-colors last:border-b-0 hover:bg-slate-50")}
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-slate-900">{displayName(item.title)}</span>
              {item.institution ? (
                <span className="block truncate text-xs text-slate-400">{item.institution}</span>
              ) : null}
            </span>
            <ReadinessBadge state={states.get(item.id) ?? "action"} copy={readiness} />
            <span className="truncate text-xs text-slate-500">{item.institution ?? copy.siteUnknown}</span>
            <span className="w-fit rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
              {(item.language || "—").toUpperCase()}
            </span>
            {item.checklist.map((step) => (
              <button
                key={step.key}
                type="button"
                title={shortLabels[step.key] ?? step.key}
                onClick={(event) => {
                  event.stopPropagation()
                  onCycleStatus(item.id, step.key, step.status)
                }}
                className={cn(
                  "h-6 truncate rounded-full px-2 text-[11px] font-medium transition-opacity hover:opacity-75",
                  PILL_STYLES[step.status],
                )}
              >
                {shortLabels[step.key] ?? step.key}
              </button>
            ))}
            <span className="flex items-center justify-end gap-1" onClick={(event) => event.stopPropagation()}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCopyInvite(item.id)}
                className="h-7 border-slate-200 px-2 text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                {copiedId === item.id ? (
                  <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Link2 className="size-3.5" aria-hidden="true" />
                )}
                {copiedId === item.id ? copy.copied : copy.copyLink}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={copy.newLink}
                onClick={() => onNewLink(item.id)}
                className="size-7 text-slate-400 hover:text-slate-900"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
              </Button>
            </span>
          </div>
        ))
      )}
    </div>
      )}
    </div>
  )
}
