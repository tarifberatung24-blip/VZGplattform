import { KpiCard } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { PlatformResult } from "@/lib/admin/platform"

/** A boolean shown as a word, never as a raw `true`/`false`. */
function BoolPill({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        on ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"
      }`}
    >
      {on ? onLabel : offLabel}
    </span>
  )
}

/**
 * Deployment readiness and data volume. The capability half is the same value the
 * `/api/health` probe serves, so this screen cannot contradict it.
 */
export function PlatformView({ locale, data }: { locale: AdminLocale; data: PlatformResult }) {
  const copy = adminCopy(locale)
  const { status } = data

  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.platformTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.platformSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.platformNote}</p>
      </header>

      {data.error ? (
        <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p>
      ) : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.platformLiveness} value={status.status === "ok" ? copy.platformOn : status.status} tone="good" />
        <KpiCard label={copy.platformRevision} value={<span className="font-mono text-base">{status.revision.slice(0, 10)}</span>} />
        <KpiCard label={copy.platformEnvironment} value={status.environment} />
        <KpiCard
          label={copy.platformCapabilities}
          value={Object.values(status.capabilities).filter(Boolean).length}
          hint={`/ ${Object.keys(status.capabilities).length}`}
        />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.platformCapabilities}</h2>
        <div className="paper mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{copy.platformTable}</th>
                <th className="px-3 py-2 font-semibold">{copy.dataStatus}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/60">
                <td className="px-3 py-2 font-medium">{copy.platformCapabilitySend}</td>
                <td className="px-3 py-2">
                  <BoolPill on={status.capabilities.send} onLabel={copy.platformOn} offLabel={copy.platformOff} />
                </td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="px-3 py-2 font-medium">{copy.platformCapabilityAutomation}</td>
                <td className="px-3 py-2">
                  <BoolPill on={status.capabilities.automationHandoff} onLabel={copy.platformOn} offLabel={copy.platformOff} />
                </td>
              </tr>
              <tr className="border-b border-border/60 last:border-0">
                <td className="px-3 py-2 font-medium">{copy.platformAwin}</td>
                <td className="px-3 py-2">
                  <BoolPill on={status.integrations.awin} onLabel={copy.platformOn} offLabel={copy.platformOff} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.platformTables}</h2>
        {!data.dbConfigured ? (
          <p className="paper mt-3 p-4 text-sm text-muted-foreground">{copy.platformDbMissing}</p>
        ) : (
          <div className="paper mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">{copy.platformTable}</th>
                  <th className="px-3 py-2 font-semibold">{copy.platformCount}</th>
                </tr>
              </thead>
              <tbody>
                {data.tables.map((row) => (
                  <tr key={row.table} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 font-mono text-xs">{row.table}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {row.count === null ? <span className="text-muted-foreground">{copy.platformUnknown}</span> : row.count}
                    </td>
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
