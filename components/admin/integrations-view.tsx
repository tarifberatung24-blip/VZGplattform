import { KpiCard } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { IntegrationResult } from "@/lib/admin/integrations"

/** Provider and connector status. No tokens, no addresses — only names and states. */
export function IntegrationsView({ locale, data }: { locale: AdminLocale; data: IntegrationResult }) {
  const copy = adminCopy(locale)
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.integrationsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.integrationsSubtitle}</p>
      </header>

      {data.notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.integrationsProviders} value={data.providers.length} />
        <KpiCard label={copy.integrationsEmails} value={data.emailTotal} />
        <KpiCard label={copy.integrationsConnectors} value={data.emailConnections.length} />
        <KpiCard label={copy.readOnly} value="—" />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.integrationsProviders}</h2>
        {data.providers.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.integrationsNone}</p>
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
                {data.providers.map((row) => (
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
        {data.emailConnections.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.integrationsNone}</p>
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
                {data.emailConnections.map((row) => (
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
