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
}: {
  label: string
  value: ReactNode
  hint?: string
  tone?: KpiTone
}) {
  return (
    <div className="paper p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className={`mt-2 text-3xl font-semibold tabular-nums tracking-tight ${TONE[tone]}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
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
                <div className="h-full rounded-full bg-primary" style={{ width: `${total ? Math.round((count / total) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
