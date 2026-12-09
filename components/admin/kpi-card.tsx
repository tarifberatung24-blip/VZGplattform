import type { ReactNode } from "react"

const TONE = {
  neutral: "text-foreground",
  good: "text-emerald-600 dark:text-emerald-400",
  warn: "text-amber-600 dark:text-amber-400",
  danger: "text-destructive",
} as const

export type KpiTone = keyof typeof TONE

/** One number with its label. Value first so the eye lands on it. */
export function KpiCard({
  label,
  value,
  hint,
  tone = "neutral",
  href,
}: {
  label: string
  value: ReactNode
  hint?: string
  tone?: KpiTone
  /** Drill-down screen for this number. */
  href?: string
}) {
  const body = (
    <>
      <span className="bar-brand absolute inset-x-5 top-0 h-px opacity-70" aria-hidden="true" />
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className={`mt-3 text-4xl font-light tabular-nums tracking-tight ${TONE[tone]}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </>
  )
  return href ? (
    <a href={href} className="paper relative block overflow-hidden p-5 transition-colors hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
      {body}
    </a>
  ) : (
    <div className="paper relative overflow-hidden p-5">{body}</div>
  )
}

/** A labelled breakdown bar for a `Record<string, number>` — counts only. */
export function StatusBreakdown({ title, data, empty }: { title: string; data: Record<string, number>; empty: string }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1])
  const total = entries.reduce((sum, [, count]) => sum + count, 0)
  return (
    <section className="paper p-4">
      <h2 className="text-sm font-bold">{title}</h2>
      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {entries.map(([key, count]) => (
            <li key={key}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-medium">{key}</span>
                <span className="tabular-nums text-muted-foreground">{count}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="bar-brand h-full rounded-full" style={{ width: `${total ? Math.round((count / total) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
