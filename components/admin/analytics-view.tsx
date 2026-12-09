import { KpiCard, StatusBreakdown } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { AnalyticsResult } from "@/lib/admin/analytics"

/** Aggregates only: event kinds, modules, error codes and a daily series. No identities. */
export function AnalyticsView({ locale, data }: { locale: AdminLocale; data: AnalyticsResult }) {
  const copy = adminCopy(locale)
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.analyticsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.analyticsSubtitle}</p>
      </header>

      {data.notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.analyticsUsers} value={data.uniqueUsers ?? "—"} hint={data.uniqueUsers === null ? copy.kpiUnavailable : undefined} />
        <KpiCard label={copy.logsEvent} value={data.total ?? "—"} hint={data.total === null ? copy.kpiUnavailable : data.truncated ? copy.truncatedHint : undefined} />
        <KpiCard label={copy.logsModule} value={data.total === null ? "—" : Object.keys(data.byModule).length} />
        <KpiCard label={copy.logsCode} value={data.total === null ? "—" : Object.keys(data.errorsByCode).length} tone={Object.keys(data.errorsByCode).length > 0 ? "warn" : "neutral"} />
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <StatusBreakdown title={copy.analyticsEvents} data={data.eventsByKind} empty={data.total === null ? copy.kpiUnavailable : copy.analyticsEmpty} />
        <StatusBreakdown title={copy.analyticsModules} data={data.byModule} empty={data.total === null ? copy.kpiUnavailable : copy.analyticsEmpty} />
        <StatusBreakdown title={copy.analyticsErrors} data={data.errorsByCode} empty={data.total === null ? copy.kpiUnavailable : copy.analyticsEmpty} />
        <StatusBreakdown title={copy.analyticsDaily} data={data.byDay} empty={data.total === null ? copy.kpiUnavailable : copy.analyticsEmpty} />
      </div>
    </div>
  )
}
