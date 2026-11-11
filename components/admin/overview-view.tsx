import { KpiCard, StatusBreakdown } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { OverviewCounts } from "@/lib/admin/overview"

/** The Overview: platform-wide counts. No content, no personal data — numbers only. */
export function OverviewView({ locale, counts, error }: { locale: AdminLocale; counts: OverviewCounts | null; error: string | null }) {
  const copy = adminCopy(locale)
  if (!counts) {
    return (
      <div className="px-6 py-8">
        <p className="paper p-4 text-sm text-muted-foreground">{copy.notConfigured}</p>
      </div>
    )
  }
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.overviewTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.overviewSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.overviewAudit}</p>
      </header>

      {error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.kpiUsers} value={counts.users} />
        <KpiCard label={copy.kpiNewUsers} value={counts.newUsers} />
        <KpiCard label={copy.kpiCases} value={counts.cases} hint={`${counts.casesWithOwner} ${copy.kpiCasesWithOwner.toLowerCase()}`} />
        <KpiCard label={copy.kpiAgentRuns} value={counts.agentRuns} />
        <KpiCard label={copy.kpiAwaiting} value={counts.awaitingApproval} tone={counts.awaitingApproval > 0 ? "warn" : "neutral"} />
        <KpiCard label={copy.kpiErrors} value={counts.errors} tone={counts.errors > 0 ? "danger" : "good"} />
        <KpiCard label={copy.kpiConsents} value={counts.consentsGranted} tone="good" />
        <KpiCard label={copy.kpiCasesWithOwner} value={counts.casesWithOwner} />
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <StatusBreakdown title={copy.casesByStatus} data={counts.casesByStatus} empty={copy.noData} />
        <StatusBreakdown title={copy.runsByStatus} data={counts.agentRunsByStatus} empty={copy.noData} />
      </div>
    </div>
  )
}
