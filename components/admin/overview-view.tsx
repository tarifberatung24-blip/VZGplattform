import { KpiCard, StatusBreakdown } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { OverviewCounts } from "@/lib/admin/overview"

function formatTimestamp(iso: string, locale: AdminLocale): string {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Europe/Berlin",
    timeZoneName: "short",
  }).format(new Date(iso))
}

/** The Overview: platform-wide counts. No content, no personal data — numbers only. */
export function OverviewView({
  locale,
  counts,
  error,
  generatedAt,
}: {
  locale: AdminLocale
  counts: OverviewCounts | null
  error: string | null
  generatedAt: string
}) {
  const copy = adminCopy(locale)
  const updated = (
    <p className="mt-2 text-xs text-muted-foreground">
      {copy.lastUpdated}: <time dateTime={generatedAt}>{formatTimestamp(generatedAt, locale)}</time>
    </p>
  )
  if (!counts) {
    return (
      <div className="px-4 py-6 sm:px-6">
        <p className="paper p-4 text-sm text-muted-foreground">{copy.notConfigured}</p>
        {updated}
      </div>
    )
  }

  // A null value means the source failed to load: show "—" and say so, never a fake zero.
  const kpi = (label: string, value: number | null, opts: { hint?: string; tone?: "neutral" | "good" | "warn" | "danger"; href?: string } = {}) =>
    value === null ? (
      <KpiCard label={label} value="—" hint={copy.kpiUnavailable} tone="neutral" href={opts.href} />
    ) : (
      <KpiCard label={label} value={value} hint={opts.hint} tone={opts.tone} href={opts.href} />
    )

  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.overviewTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.overviewSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.overviewAudit}</p>
        {updated}
      </header>

      {error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${error}`}</p> : null}

      <div className="mt-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {kpi(copy.kpiUsers, counts.users, { href: `/${locale}/admin/users` })}
        {kpi(copy.kpiNewUsers, counts.newUsers, { href: `/${locale}/admin/users` })}
        {kpi(copy.kpiCases, counts.cases, {
          hint: counts.casesWithOwner === null ? undefined : `${counts.casesWithOwner} ${copy.kpiCasesWithOwner.toLowerCase()}`,
        })}
        {kpi(copy.kpiAgentRuns, counts.agentRuns, { href: `/${locale}/admin/agents` })}
        {kpi(copy.kpiAwaiting, counts.awaitingApproval, { tone: counts.awaitingApproval ? "warn" : "neutral", href: `/${locale}/admin/agents` })}
        {kpi(copy.kpiErrors, counts.errors, { tone: counts.errors ? "danger" : "good", href: `/${locale}/admin/logs?severity=error` })}
        {kpi(copy.kpiConsents, counts.consentsGranted, { tone: "good" })}
        {kpi(copy.kpiCasesWithOwner, counts.casesWithOwner, { href: `/${locale}/admin/users` })}
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <StatusBreakdown title={copy.casesByStatus} data={counts.casesByStatus ?? {}} empty={counts.casesByStatus ? copy.noData : copy.kpiUnavailable} />
        <StatusBreakdown title={copy.runsByStatus} data={counts.agentRunsByStatus ?? {}} empty={counts.agentRunsByStatus ? copy.noData : copy.kpiUnavailable} />
      </div>
    </div>
  )
}
