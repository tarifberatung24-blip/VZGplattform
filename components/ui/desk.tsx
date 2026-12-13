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
  surface = "desk",
  className,
}: {
  href: string
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
  label: string
  hint?: string
  /** "glass" places the card on the light theme's translucent surface. */
  surface?: "desk" | "glass"
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex min-h-[5.5rem] items-center gap-3 p-4 transition-colors",
        surface === "glass"
          ? cn(glassSurface, "rounded-[var(--radius)] hover:bg-white/60")
          : cn(
              deskCard,
              "hover:border-slate-300 hover:bg-slate-50",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]",
            ),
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
  className,
}: {
  title: string
  count?: number
  action?: React.ReactNode
  /** Border override for a non-white surface (the light theme's glass cards). */
  className?: string
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3", className)}>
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

/* ── Light theme system ─────────────────────────────────────────────────────
 *
 * The warm glass design used by the light workspace shell. Every token lives in
 * `app/globals.css` under `.horizon-light`, which the shell applies to its root.
 * These components are presentational and safe in server components; they use
 * CSS transitions only (no animation dependency).
 */

/** Translucent white pane: 20px blur, 1px light border, soft drop shadow. */
export const glassSurface =
  "border border-[color:var(--glass-border)] bg-[var(--glass)] shadow-[var(--shadow)] backdrop-blur-[20px]"

export function GlassCard({
  hover = true,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius)] p-6",
        glassSurface,
        "transition-transform duration-200 ease-out motion-reduce:transition-none",
        hover &&
          "hover:-translate-y-[5px] focus-within:-translate-y-[5px] motion-reduce:hover:translate-y-0 motion-reduce:focus-within:translate-y-0",
        className,
      )}
      {...props}
    />
  )
}

/** The solid maroon card, for the one message that must stand out. */
export function AccentCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius)] bg-[var(--accent)] p-6 text-white shadow-[var(--shadow)]",
        className,
      )}
      {...props}
    />
  )
}

export type BadgeTone = "accent" | "neutral" | "positive" | "negative"

const badgeToneClasses: Record<BadgeTone, string> = {
  accent: "bg-[var(--accent)] text-white",
  neutral: "border border-white/60 bg-white/50 text-[color:var(--text-muted)]",
  positive: "bg-emerald-100 text-emerald-800",
  negative: "bg-red-100 text-red-800",
}

/** Small pill for counts, deltas and statuses. */
export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        badgeToneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Icon circle, label, big number and an optional percentage delta. */
export function StatCard({
  icon: Icon,
  label,
  value,
  change,
  className,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
  label: string
  value: React.ReactNode
  change?: number
  className?: string
}) {
  const tone: BadgeTone =
    change === undefined || change === 0 ? "neutral" : change > 0 ? "positive" : "negative"
  const changeLabel = change === undefined ? null : `${change > 0 ? "+" : ""}${change}%`

  return (
    <GlassCard className={cn("flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-6", className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[color:var(--accent)] sm:size-12">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-[color:var(--text-muted)]">{label}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-2">
          <p className="text-xl font-semibold tracking-tight text-[color:var(--text)] tabular-nums sm:text-2xl">{value}</p>
          {changeLabel ? <Badge tone={tone}>{changeLabel}</Badge> : null}
        </div>
      </div>
    </GlassCard>
  )
}

const pillVariants: Record<"accent" | "glass" | "light", string> = {
  accent: "bg-[var(--accent)] text-white hover:bg-[#5A2325]",
  glass:
    "border border-[color:var(--glass-border)] bg-[var(--glass)] text-[color:var(--text)] shadow-[var(--shadow)] backdrop-blur-[20px] hover:bg-white/60",
  /** For use on the maroon AccentCard, where a glass pill loses its contrast. */
  light: "bg-white text-[color:var(--accent)] shadow-[var(--shadow)] hover:bg-white/90",
}

export type PillButtonProps = {
  variant?: "accent" | "glass" | "light"
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
  className?: string
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  title?: string
  "aria-label"?: string
} & ({ href: string } | ({ href?: undefined } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "className" | "children">))

/** PillButton's look, for a control that must be another element (e.g. a file-picker label). */
export function pillClassName(variant: "accent" | "glass" | "light" = "accent", className?: string) {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold",
    "transition-colors duration-200 disabled:pointer-events-none disabled:opacity-60",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2",
    pillVariants[variant],
    className,
  )
}

/** Rounded-full action. Renders a link when `href` is set; pass an already localized path. */
export function PillButton({
  variant = "accent",
  icon: Icon,
  href,
  onClick,
  disabled,
  title,
  "aria-label": ariaLabel,
  className,
  children,
  ...buttonProps
}: PillButtonProps) {
  const classes = pillClassName(variant, className)
  const content = (
    <>
      {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
      <span className="truncate">{children}</span>
    </>
  )

  if (href) {
    return (
      <Link href={href} onClick={onClick} title={title} aria-label={ariaLabel} className={classes}>
        {content}
      </Link>
    )
  }

  return (
    <button
      {...buttonProps}
      type={("type" in buttonProps ? buttonProps.type : undefined) ?? "button"}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      className={classes}
    >
      {content}
    </button>
  )
}
