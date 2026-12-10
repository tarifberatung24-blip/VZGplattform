import * as React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * Shared surfaces extracted from the EU-Workforce Welcome Desk.
 *
 * The Welcome Desk manager UI established one quiet visual language: a light
 * slate canvas, white cards with a single hairline border, small uppercase
 * labels, tabular numbers and a dark accent for the primary action. Those
 * tokens used to be copied as a local `CARD` string inside the manager
 * overview. They live here so the consumer dashboard and the Welcome Desk read
 * as the same product instead of two designs.
 */

/** The canvas used by the Welcome Desk manager screens. */
export const deskPage = "min-h-full bg-[#F8FAFC] px-4 py-6 text-slate-900 sm:px-6 lg:px-8"
/** The shared content rail. */
export const deskRail = "mx-auto w-full max-w-[1100px]"
/** The one card surface. */
export const deskCard = "rounded-xl border border-slate-200 bg-white"
/** Muted body text. */
export const deskMuted = "text-slate-500"

export function DeskCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(deskCard, className)} {...props} />
}

export function DeskPageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
    </header>
  )
}

export function DeskActionCard({
  href,
  icon: Icon,
  label,
  hint,
  className,
}: {
  href: string
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
  label: string
  hint?: string
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        deskCard,
        "group flex min-h-[5.5rem] items-center gap-3 p-4 transition-colors hover:border-slate-300 hover:bg-slate-50",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]",
        className,
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-slate-900 group-hover:text-white">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-900">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-slate-500">{hint}</span> : null}
      </span>
    </Link>
  )
}

export type DeskTone = "neutral" | "info" | "success" | "warning" | "danger"

const toneClasses: Record<DeskTone, string> = {
  neutral: "bg-slate-100 text-slate-600",
  info: "bg-sky-50 text-sky-700",
  success: "bg-emerald-50 text-emerald-700",
  warning: "bg-amber-50 text-amber-700",
  danger: "bg-red-50 text-red-700",
}

export function DeskStatusBadge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: DeskTone
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function DeskSectionHeader({
  title,
  count,
  action,
}: {
  title: string
  count?: number
  action?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        {title}
        {typeof count === "number" ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold tabular-nums text-slate-600">
            {count}
          </span>
        ) : null}
      </h2>
      {action}
    </div>
  )
}

export function DeskEmpty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-sm text-slate-400">{children}</p>
}
