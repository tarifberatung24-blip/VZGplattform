"use client"

import { Bell, Plus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ManagerCopy } from "./types"

export function ManagerTopbar({
  copy,
  viewTitle,
  query,
  onQueryChange,
  liveAlerts,
  onOpenAlerts,
  ctaLabel,
  onCta,
}: {
  copy: ManagerCopy
  viewTitle: string
  query: string
  onQueryChange: (value: string) => void
  liveAlerts: number
  onOpenAlerts: () => void
  ctaLabel: string | null
  onCta: (() => void) | null
}) {
  return (
    <header className="flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        <span className="hidden font-medium text-slate-400 sm:inline">{copy.appName}</span>
        <span className="hidden text-slate-300 sm:inline">/</span>
        <span className="truncate font-semibold text-slate-900">{viewTitle}</span>
      </div>

      <div className="relative ml-auto w-full max-w-56 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchPlaceholder}
          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-slate-300 focus:bg-white"
        />
      </div>

      <button
        type="button"
        onClick={onOpenAlerts}
        aria-label={copy.navLiveOps}
        className="relative flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
      >
        <Bell className="size-4" aria-hidden="true" />
        {liveAlerts > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {liveAlerts}
          </span>
        ) : null}
      </button>

      {ctaLabel && onCta ? (
        <Button
          type="button"
          onClick={onCta}
          className={cn("h-9 shrink-0 bg-[#111827] px-4 text-white hover:bg-[#1f2937]")}
        >
          <Plus className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">{ctaLabel}</span>
        </Button>
      ) : null}
    </header>
  )
}
