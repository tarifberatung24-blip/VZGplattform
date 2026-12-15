import { KpiCard, StatusBreakdown } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { AnalyticsResult } from "@/lib/admin/analytics"
import type { OnboardingPriorityStats } from "@/lib/admin/onboarding-analytics"
import { onboardingServices } from "@/lib/navigation/service-catalog"

/** Aggregates only: event kinds, modules, error codes and a daily series. No identities. */
export function AnalyticsView({ locale, data, onboarding }: { locale: AdminLocale; data: AnalyticsResult; onboarding: OnboardingPriorityStats }) {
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

      <section className="paper mt-5 p-4" aria-labelledby="admin-onboarding-priorities">
        <h2 id="admin-onboarding-priorities" className="text-sm font-bold">{copy.onboardingPrioritiesTitle}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{copy.onboardingPrioritiesSubtitle}</p>
        {onboarding.notConfigured ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.notConfigured}</p>
        ) : onboarding.error ? (
          <p role="alert" className="mt-3 text-sm text-destructive">{`${copy.partial} ${onboarding.error}`}</p>
        ) : onboarding.totalSelections === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.onboardingPrioritiesEmpty}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-1.5 pr-3">{copy.onboardingPrioritiesService}</th>
                  <th className="px-2 py-1.5 text-right">{copy.onboardingPrioritiesP1}</th>
                  <th className="px-2 py-1.5 text-right">{copy.onboardingPrioritiesP2}</th>
                  <th className="px-2 py-1.5 text-right">{copy.onboardingPrioritiesP3}</th>
                  <th className="px-2 py-1.5 text-right">{copy.onboardingPrioritiesP4}</th>
                  <th className="py-1.5 pl-2 text-right">{copy.onboardingPrioritiesTotal}</th>
                </tr>
              </thead>
              <tbody>
                {onboardingServices.map((entry) => {
                  const counts = onboarding.byServicePriority[entry.id] ?? [0, 0, 0, 0]
                  const total = onboarding.byService[entry.id] ?? 0
                  return (
                    <tr key={entry.id} className="border-t border-border">
                      <td className="py-1.5 pr-3">{entry.title[locale]}</td>
                      {counts.map((count, index) => (
                        <td key={index} className="px-2 py-1.5 text-right tabular-nums">{count}</td>
                      ))}
                      <td className="py-1.5 pl-2 text-right font-medium tabular-nums">{total}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

    </div>
  )
}
