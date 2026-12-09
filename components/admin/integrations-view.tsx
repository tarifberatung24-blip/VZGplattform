import { KpiCard } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { IntegrationResult } from "@/lib/admin/integrations"

/** Provider and connector status. No tokens, no addresses — only names and states. */
export function IntegrationsView({ locale, data }: { locale: AdminLocale; data: IntegrationResult }) {
  const copy = adminCopy(locale)
  const providers = data.providers
  const emails = data.emailConnections
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.integrationsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.integrationsSubtitle}</p>
      </header>

      {data.notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.integrationsProviders} value={providers?.length ?? "—"} hint={providers ? undefined : copy.kpiUnavailable} />
        <KpiCard label={copy.integrationsEmails} value={data.emailTotal ?? "—"} hint={data.emailTotal === null ? copy.kpiUnavailable : undefined} />
        <KpiCard label={copy.integrationsConnectors} value={emails?.length ?? "—"} hint={emails ? undefined : copy.kpiUnavailable} />
        <KpiCard label={copy.wdAiGuidance} value={data.ai.guidance === "provider" ? copy.wdAiState.enabled : copy.wdAiFallback} tone={data.ai.guidance === "provider" ? "good" : "warn"} hint={data.ai.providerHost ?? undefined} />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.wdAiTitle}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{copy.wdAiNote}</p>
        <dl className="paper mt-3 divide-y divide-border/60 text-sm">
          {([
            [copy.wdAiMessages, data.ai.messages],
            [copy.wdAiDocuments, data.ai.documentAi],
          ] as const).map(([label, state]) => (
            <div key={label} className="flex items-center justify-between gap-3 px-3 py-2">
              <dt className="font-medium">{label}</dt>
              <dd className={state === "enabled" ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>{copy.wdAiState[state]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.integrationsProviders}</h2>
        {!providers || providers.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{providers ? copy.integrationsNone : copy.kpiUnavailable}</p>
        ) : (
          <div className="paper mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">{copy.dataModule}</th>
                  <th className="px-3 py-2 font-semibold">{copy.dataStatus}</th>
                  <th className="px-3 py-2 font-semibold">{copy.integrationsEmailStatus}</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((row) => (
                  <tr key={row.key} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 font-medium">{row.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{row.availability}</td>
                    <td className="px-3 py-2 text-muted-foreground">{row.capabilityStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.integrationsEmails}</h2>
        {!emails || emails.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{emails ? copy.integrationsNone : copy.kpiUnavailable}</p>
        ) : (
          <div className="paper mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">{copy.dataModule}</th>
                  <th className="px-3 py-2 font-semibold">{copy.dataCount}</th>
                </tr>
              </thead>
              <tbody>
                {emails.map((row) => (
                  <tr key={row.provider} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 font-medium">{row.provider}</td>
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
