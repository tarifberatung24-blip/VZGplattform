"use client"

import { Bell, CheckCircle2, FileWarning, Users, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { deskCard as CARD } from "@/components/ui/desk"
import { cn } from "@/lib/utils"
import {
  PIPELINE_STAGES,
  caseProgress,
  displayName,
  languageTag,
  pulseLabel,
  PULSE_STYLES,
  type Candidate,
  type LiveWorker,
  type ManagerCopy,
  type SiteCase,
} from "./types"

export function ManagerOverview({
  copy,
  locale,
  cases,
  liveWorkers,
  candidates,
  query,
  onOpenCase,
  onJumpLive,
  onOpenLive,
  onAddCandidate,
}: {
  copy: ManagerCopy
  locale: string
  cases: SiteCase[]
  liveWorkers: LiveWorker[]
  candidates: Candidate[]
  query: string
  onOpenCase: (caseId: string) => void
  onJumpLive: (caseId: string) => void
  onOpenLive: () => void
  onAddCandidate?: () => void
}) {
  const matches = (value: string) => value.toLowerCase().includes(query.toLowerCase())
  const term = query.trim().toLowerCase()

  const attention = cases
    .map((item) => ({ item, progress: caseProgress(item.checklist) }))
    .filter(({ progress }) => !progress.complete)
    .filter(({ item }) => !term || matches(displayName(item.title)) || matches(item.institution ?? ""))
    .sort((a, b) => b.progress.blocked - a.progress.blocked || a.progress.percent - b.progress.percent)

  const openSteps = cases.reduce((sum, item) => sum + caseProgress(item.checklist).open, 0)
  const blockedSteps = cases.reduce((sum, item) => sum + caseProgress(item.checklist).blocked, 0)
  const readyCount = cases.filter((item) => caseProgress(item.checklist).complete).length
  const liveAlerts = liveWorkers.filter(
    (worker) => worker.statusTag === "issue" || worker.latestSenderRole === "worker",
  ).length

  const pulse = liveWorkers
    .filter((worker) => !term || matches(worker.name) || matches(worker.site))
    .slice()
    .sort((a, b) => (b.latestMessageAt ?? "").localeCompare(a.latestMessageAt ?? ""))
    .slice(0, 5)

  const stageCounts = PIPELINE_STAGES.map(
    (stage) => [stage, candidates.filter((candidate) => candidate.stage === stage).length] as const,
  )
  const pipelineTotal = stageCounts.reduce((sum, [, count]) => sum + count, 0)

  const kpis: { label: string; value: number; icon: LucideIcon; sub?: string; alert?: boolean }[] = [
    { label: copy.kpiActiveWorkers, value: cases.length, icon: Users },
    { label: copy.kpiReadyForSite, value: readyCount, icon: CheckCircle2, sub: copy.kpiReadySub },
    { label: copy.kpiPendingDocs, value: openSteps, icon: FileWarning, sub: `${blockedSteps} ${copy.blockedBadge}` },
    { label: copy.kpiOpenAlerts, value: liveAlerts, icon: Bell, alert: true },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, sub, alert }) => (
          <button
            key={label}
            type="button"
            onClick={alert ? onOpenLive : undefined}
            className={cn(CARD, "p-4 text-left", alert && "transition-colors hover:bg-slate-50")}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
                {sub ? <p className="mt-0.5 text-xs text-slate-400">{sub}</p> : null}
              </div>
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", alert && value > 0 ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500")}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
            </div>
          </button>
        ))}
      </div>

      <section className={cn(CARD, "min-w-0")}>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">{copy.nextActionsHeading}</h2>
          <span className="text-xs text-slate-500">{Math.min(attention.length, 3)}</span>
        </div>
        {attention.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">{copy.nextActionsEmpty}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {attention.slice(0, 3).map(({ item, progress }) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpenCase(item.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/40"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-900">{displayName(item.title)}</span>
                    <span className="text-xs text-slate-500">{progress.percent}% · {copy.open}</span>
                  </span>
                  {progress.blocked > 0 ? (
                    <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                      {copy.blockedBadge}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={cn(CARD, "min-w-0")}>
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">{copy.needsAttention}</h2>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-600">
              {attention.length}
            </span>
          </div>
          <div className="max-h-80 space-y-2 overflow-y-auto p-3">
            {attention.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">{copy.empty}</p>
            ) : (
              attention.map(({ item, progress }) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenCase(item.id)}
                  className="flex w-full items-center gap-3 rounded-lg border border-slate-100 px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{displayName(item.title)}</span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-slate-100">
                        <span
                          className={cn("block h-full rounded-full", progress.blocked > 0 ? "bg-red-500" : "bg-emerald-500")}
                          style={{ width: `${progress.percent}%` }}
                        />
                      </span>
                      <span className="text-[11px] tabular-nums text-slate-400">{progress.percent}%</span>
                    </span>
                  </span>
                  {progress.blocked > 0 ? (
                    <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                      {copy.blockedBadge}
                    </span>
                  ) : null}
                  <span className="shrink-0 text-xs font-semibold text-slate-900 underline-offset-2 hover:underline">
                    {copy.open}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className={cn(CARD, "min-w-0")}>
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">{copy.liveSitePulse}</h2>
            <button
              type="button"
              onClick={onOpenLive}
              className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
            >
              {copy.navLiveOps} →
            </button>
          </div>
          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {pulse.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">{copy.liveEmpty}</p>
            ) : (
              pulse.map((worker) => (
                <button
                  key={worker.caseId}
                  type="button"
                  onClick={() => onJumpLive(worker.caseId)}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">{worker.name}</span>
                      {worker.statusTag ? (
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium", PULSE_STYLES[worker.statusTag])}>
                          {pulseLabel(worker.statusTag, copy)}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">
                      {worker.latestTranslatedTextDe || copy.liveTranslationFallback}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                      {languageTag(worker)}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {worker.latestMessageAt
                        ? new Date(worker.latestMessageAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
                        : ""}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      <section className={CARD}>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">{copy.hiringSnapshot}</h2>
          {onAddCandidate ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onAddCandidate}
              className="h-8 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
            >
              + {copy.addCandidate}
            </Button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          {stageCounts.map(([stage, count]) => (
            <div key={stage} className="rounded-lg bg-slate-50 px-3 py-2.5">
              <p className="text-xl font-semibold tabular-nums text-slate-900">{count}</p>
              <p className="text-xs text-slate-500">
                {stage === "new" ? copy.candidateNew
                  : stage === "screening" ? copy.candidateScreening
                    : stage === "offer" ? copy.candidateOffer
                      : copy.candidateHired}
              </p>
            </div>
          ))}
        </div>
        {pipelineTotal > 0 ? (
          <div className="mx-4 mb-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
            {stageCounts.map(([stage, count]) =>
              count > 0 ? (
                <span
                  key={stage}
                  className={cn(
                    "h-full",
                    stage === "new" ? "bg-slate-300"
                      : stage === "screening" ? "bg-sky-400"
                        : stage === "offer" ? "bg-indigo-500"
                          : "bg-emerald-500",
                  )}
                  style={{ width: `${(count / pipelineTotal) * 100}%` }}
                />
              ) : null,
            )}
          </div>
        ) : null}
      </section>
    </div>
  )
}
