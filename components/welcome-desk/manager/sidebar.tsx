"use client"

import { BriefcaseBusiness, GraduationCap, LayoutGrid, MessageCircle, ShieldCheck, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ManagerCopy, ManagerView } from "./types"

type NavItem = {
  key: ManagerView
  label: string
  icon: typeof LayoutGrid
  count: number
  alert?: boolean
}

export function ManagerSidebar({
  copy,
  view,
  hiringCount,
  canManageHiring,
  liveAlerts,
  trainingLabel,
  complianceLabel,
  complianceCount = 0,
  onViewChange,
}: {
  copy: ManagerCopy
  view: ManagerView
  hiringCount: number
  canManageHiring: boolean
  liveAlerts: number
  trainingLabel: string
  complianceLabel: string
  complianceCount?: number
  onViewChange: (view: ManagerView) => void
}) {
  const items: NavItem[] = [
    { key: "overview", label: copy.navOverview, icon: LayoutGrid, count: 0 },
    { key: "people", label: copy.navPeople, icon: Users, count: 0 },
    ...(canManageHiring ? [{ key: "hiring" as const, label: copy.navHiring, icon: BriefcaseBusiness, count: hiringCount }] : []),
    { key: "live", label: copy.navLiveOps, icon: MessageCircle, count: liveAlerts, alert: true },
    { key: "training", label: trainingLabel, icon: GraduationCap, count: 0 },
    { key: "compliance", label: complianceLabel, icon: ShieldCheck, count: complianceCount },
  ]

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
        <span className="flex size-7 items-center justify-center rounded-lg bg-[#111827] text-xs font-bold text-white">
          H
        </span>
        <span className="truncate text-sm font-semibold tracking-tight text-slate-900">{copy.appName}</span>
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label={copy.appName}>
        {items.map(({ key, label, icon: Icon, count, alert }) => (
          <button
            key={key}
            type="button"
            onClick={() => onViewChange(key)}
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              view === key
                ? "bg-slate-100 text-slate-900"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
            )}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </span>
            {count > 0 ? (
              <span
                className={cn(
                  "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                  alert ? "bg-red-500 text-white" : "bg-slate-200 text-slate-700",
                )}
              >
                {count}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            M
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">{copy.appName}</p>
            <p className="truncate text-xs text-slate-500">{copy.managerLabel}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
