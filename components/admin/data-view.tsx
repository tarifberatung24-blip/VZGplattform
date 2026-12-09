import { KpiCard, StatusBreakdown } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { DataResult } from "@/lib/admin/data"

/** Case and document shape. Counts and statuses only, never a title or a file name. */
export function DataView({
  locale,
  data,
}: {
  locale: AdminLocale
  data: DataResult
}) {
  const copy = adminCopy(locale)
  const truncatedHint = data.truncated ? copy.truncatedHint : undefined
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.dataTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.dataSubtitle}</p>
      </header>

      {data.notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.kpiCases} value={data.casesTotal ?? "—"} hint={data.casesTotal === null ? copy.kpiUnavailable : truncatedHint} />
        <KpiCard label={copy.kpiDocuments} value={data.documentsTotal ?? "—"} hint={data.documentsTotal === null ? copy.kpiUnavailable : truncatedHint} />
        <KpiCard label={copy.dataModule} value={data.casesByModule ? Object.keys(data.casesByModule).length : "—"} />
        <KpiCard label={copy.dataStatus} value={data.documentsByStatus ? Object.keys(data.documentsByStatus).length : "—"} />
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <StatusBreakdown title={copy.dataCases} data={data.casesByModule ?? {}} empty={data.casesByModule ? copy.noData : copy.kpiUnavailable} />
        <StatusBreakdown title={copy.dataDocuments} data={data.documentsByStatus ?? {}} empty={data.documentsByStatus ? copy.noData : copy.kpiUnavailable} />
      </div>
    </div>
  )
}
