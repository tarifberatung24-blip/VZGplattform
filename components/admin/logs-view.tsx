import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import { formatDateTime } from "./labels"
import type { AuditRow, ProductEventRow } from "@/lib/admin/logs"

function shortId(id: string | null): string {
  return id ? id.slice(0, 8) : "—"
}

/** Two tables: admin actions and product events. Newest first, ids shortened, no content. */
export function LogsView({
  locale,
  audit,
  events,
  error,
}: {
  locale: AdminLocale
  audit: AuditRow[]
  events: ProductEventRow[]
  error: string | null
}) {
  const copy = adminCopy(locale)
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.logsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.logsSubtitle}</p>
      </header>

      {error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${error}`}</p> : null}

      <section className="mt-5">
        <h2 className="text-sm font-bold">{copy.logsAudit}</h2>
        <div className="paper mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{copy.logsWhen}</th>
                <th className="px-3 py-2 font-semibold">{copy.logsAction}</th>
                <th className="px-3 py-2 font-semibold">{copy.logsActor}</th>
                <th className="px-3 py-2 font-semibold">{copy.logsTarget}</th>
              </tr>
            </thead>
            <tbody>
              {audit.length === 0 ? (
                <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">{copy.logsEmpty}</td></tr>
              ) : (
                audit.map((row) => (
                  <tr key={row.id} className="border-b border-border/60 last:border-0">
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">{formatDateTime(row.createdAt, locale)}</td>
                    <td className="px-3 py-2 font-medium">{row.action}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{shortId(row.actorId)}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{shortId(row.caseId)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.logsProduct}</h2>
        <div className="paper mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{copy.logsWhen}</th>
                <th className="px-3 py-2 font-semibold">{copy.logsEvent}</th>
                <th className="px-3 py-2 font-semibold">{copy.logsModule}</th>
                <th className="px-3 py-2 font-semibold">{copy.logsStep}</th>
                <th className="px-3 py-2 font-semibold">{copy.logsCode}</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">{copy.logsEmpty}</td></tr>
              ) : (
                events.map((row) => (
                  <tr key={row.id} className="border-b border-border/60 last:border-0">
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">{formatDateTime(row.createdAt, locale)}</td>
                    <td className="px-3 py-2 font-medium">{row.event}</td>
                    <td className="px-3 py-2 text-muted-foreground">{row.module}</td>
                    <td className="px-3 py-2 text-muted-foreground">{row.step ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{row.code ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
