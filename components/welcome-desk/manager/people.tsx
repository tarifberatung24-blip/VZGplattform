"use client"

import { Check, Link2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { stepShortLabel } from "@/lib/welcome-desk/pilot-copy"
import { PILL_STYLES, displayName, type ChecklistStatus, type ManagerCopy, type SiteCase } from "./types"

const GRID =
  "grid grid-cols-[minmax(10rem,1.3fr)_minmax(7rem,0.9fr)_3.5rem_repeat(6,minmax(4.75rem,auto))_minmax(7.5rem,auto)] items-center gap-x-3"

export function ManagerPeople({
  copy,
  locale,
  cases,
  query,
  copiedId,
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
  onOpenCase: (caseId: string) => void
  onCycleStatus: (caseId: string, stepKey: string, status: ChecklistStatus) => void
  onCopyInvite: (caseId: string) => void
  onNewLink: (caseId: string) => void
}) {
  const lang = locale === "bg" ? "bg" : "de"
  const shortLabels = stepShortLabel[lang] ?? stepShortLabel.de
  const stepKeys = Object.keys(shortLabels)
  const term = query.trim().toLowerCase()
  const visible = cases.filter(
    (item) => !term
      || displayName(item.title).toLowerCase().includes(term)
      || (item.institution ?? "").toLowerCase().includes(term),
  )

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <div className={cn(GRID, "border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400")}>
        <span>{copy.name}</span>
        <span>{copy.site}</span>
        <span>{copy.language}</span>
        {stepKeys.map((key) => (
          <span key={key} className="truncate">{shortLabels[key] ?? key}</span>
        ))}
        <span className="text-right">{copy.copyLink}</span>
      </div>

      {visible.length === 0 ? (
        <p className="p-10 text-center text-sm text-slate-400">{copy.empty}</p>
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
  )
}
