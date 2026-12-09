import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import { formatDateTime } from "./labels"
import type { AuditRow, ProductEventRow } from "@/lib/admin/logs"

function shortId(id: string | null): string {
  return id ? id.slice(0, 8) : "—"
}

type Filters = { from?: string; to?: string; action?: string; module?: string; severity?: string; page?: number }

/**
 * Two tables: admin actions and product events. Newest first, ids shortened, no
 * content. The filter form is a plain GET form, so the query lives in the URL and
 * the whole screen stays a server component with no client state.
 */
export function LogsView({
  locale,
  audit,
  events,
  auditTotal,
  eventsTotal,
  page,
  pageSize,
  filters,
  error,
  notConfigured,
}: {
  locale: AdminLocale
  audit: AuditRow[]
  events: ProductEventRow[]
  auditTotal: number
  eventsTotal: number
  page: number
  pageSize: number
  filters: Filters
  error: string | null
  notConfigured: boolean
}) {
  const copy = adminCopy(locale)
  const pages = Math.max(1, Math.ceil(Math.max(auditTotal, eventsTotal) / pageSize))
  const base = `/${locale}/admin/logs`
  const query = (next: number) => {
    const params = new URLSearchParams()
    if (filters.from) params.set("from", filters.from)
    if (filters.to) params.set("to", filters.to)
    if (filters.action) params.set("action", filters.action)
    if (filters.module) params.set("module", filters.module)
    if (filters.severity) params.set("severity", filters.severity)
    if (next > 1) params.set("page", String(next))
    const s = params.toString()
    return s ? `${base}?${s}` : base
  }

  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.logsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.logsSubtitle}</p>
      </header>

      {notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${error}`}</p> : null}

      <form method="get" action={base} className="mt-5 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {copy.filterFrom}
          <input type="date" name="from" defaultValue={filters.from ?? ""} className="rounded-sm border border-border bg-background px-2 py-1.5 text-sm text-foreground" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {copy.filterTo}
          <input type="date" name="to" defaultValue={filters.to ?? ""} className="rounded-sm border border-border bg-background px-2 py-1.5 text-sm text-foreground" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {copy.filterAction}
          <input type="text" name="action" defaultValue={filters.action ?? ""} placeholder="admin.view_" className="rounded-sm border border-border bg-background px-2 py-1.5 text-sm text-foreground" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {copy.logsModule}
          <input type="text" name="module" defaultValue={filters.module ?? ""} placeholder="welcome-desk" className="rounded-sm border border-border bg-background px-2 py-1.5 text-sm text-foreground" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {copy.filterSeverity}
          <select name="severity" defaultValue={filters.severity ?? ""} className="rounded-sm border border-border bg-background px-2 py-1.5 text-sm text-foreground">
            <option value="">{copy.filterSeverityAll}</option>
            <option value="error">{copy.filterSeverityError}</option>
            <option value="info">{copy.filterSeverityInfo}</option>
          </select>
        </label>
        <button type="submit" className="rounded-sm bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">{copy.filterApply}</button>
        <a href={base} className="text-sm font-medium text-muted-foreground hover:text-foreground">{copy.filterClear}</a>
      </form>

      {filters.module || filters.severity ? <p className="mt-3 text-xs text-muted-foreground">{copy.filterScopedHint}</p> : null}

      <section className="mt-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-bold">{copy.logsAudit}</h2>
          <span className="text-xs text-muted-foreground">{copy.rows(auditTotal)}</span>
        </div>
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
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-bold">{copy.logsProduct}</h2>
          <span className="text-xs text-muted-foreground">{copy.rows(eventsTotal)}</span>
        </div>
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

      {pages > 1 ? (
        <nav className="mt-6 flex items-center justify-between gap-4" aria-label={copy.logsTitle}>
          {page > 1 ? <a href={query(page - 1)} className="text-sm font-medium text-primary hover:underline">← {copy.pagePrev}</a> : <span />}
          <span className="text-xs text-muted-foreground">{copy.pageOf(page, pages)}</span>
          {page < pages ? <a href={query(page + 1)} className="text-sm font-medium text-primary hover:underline">{copy.pageNext} →</a> : <span />}
        </nav>
      ) : null}
    </div>
  )
}
