import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import { formatDateTime } from "./labels"
import type { AgentRunRow } from "@/lib/admin/agents"

const STATUS_TONE: Record<string, string> = {
  completed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  running: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  awaiting_approval: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  paused: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  failed: "bg-destructive/10 text-destructive",
  dead_letter: "bg-destructive/10 text-destructive",
}

function duration(row: AgentRunRow, locale: AdminLocale): string {
  if (!row.startedAt) return "—"
  const end = row.completedAt ? Date.parse(row.completedAt) : Date.now()
  const ms = end - Date.parse(row.startedAt)
  if (Number.isNaN(ms) || ms < 0) return "—"
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return locale === "de" ? `${seconds} s` : `${seconds} с`
  const minutes = Math.round(seconds / 60)
  return locale === "de" ? `${minutes} min` : `${minutes} мин`
}

/** Agent runs: status, attempts, duration and step counts. Never objective text content beyond the stored label. */
export function AgentsView({ locale, runs, error, notConfigured }: { locale: AdminLocale; runs: AgentRunRow[]; error: string | null; notConfigured: boolean }) {
  const copy = adminCopy(locale)
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.agentsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.agentsSubtitle}</p>
      </header>

      {notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${error}`}</p> : null}

      {runs.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">{copy.agentsEmpty}</p>
      ) : (
        <div className="paper mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{copy.logsWhen}</th>
                <th className="px-3 py-2 font-semibold">{copy.agentsObjective}</th>
                <th className="px-3 py-2 font-semibold">{copy.agentsLead}</th>
                <th className="px-3 py-2 font-semibold">{copy.agentsStatus}</th>
                <th className="px-3 py-2 font-semibold">{copy.agentsAttempts}</th>
                <th className="px-3 py-2 font-semibold">{copy.agentsDuration}</th>
                <th className="px-3 py-2 font-semibold">{copy.agentsSteps}</th>
                <th className="px-3 py-2 font-semibold">{copy.agentsError}</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">{formatDateTime(row.createdAt, locale)}</td>
                  <td className="max-w-[16rem] truncate px-3 py-2 font-medium" title={row.objective ?? undefined}>{row.objective ?? "—"}</td>
                  <td className="px-3 py-2 text-muted-foreground">{row.leadAgent ?? "—"}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[row.status] ?? "bg-muted text-muted-foreground"}`}>{row.status}</span>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.attempt}/{row.maxAttempts}</td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{duration(row, locale)}</td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.steps}</td>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{row.errorCode ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
