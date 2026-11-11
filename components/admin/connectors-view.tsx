import type { ReactNode } from "react"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { ConnectorsResult, ConnectorRow } from "@/lib/admin/connectors"

/** The word for each connector kind. A kind with no word shows its raw key, never a guess. */
function kindLabel(kind: ConnectorRow["kind"], locale: AdminLocale): string {
  const copy = adminCopy(locale)
  switch (kind) {
    case "provider":
      return copy.connectorsKindProvider
    case "finance":
      return copy.connectorsKindFinance
    case "email":
      return copy.connectorsKindEmail
    case "affiliate":
      return copy.connectorsKindAffiliate
  }
}

/** Connectors and whether their credential is present. Values are never read. */
export function ConnectorsView({
  locale,
  data,
  smtpEditor,
}: {
  locale: AdminLocale
  data: ConnectorsResult
  smtpEditor?: ReactNode
}) {
  const copy = adminCopy(locale)

  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.connectorsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.connectorsSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.connectorsNote}</p>
      </header>

      {data.notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <section className="mt-5">
        <h2 className="text-sm font-bold">{copy.connectorsTitle}</h2>
        {data.connectors.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.connectorsNone}</p>
        ) : (
          <div className="paper mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">{copy.connectorsName}</th>
                  <th className="px-3 py-2 font-semibold">{copy.connectorsKind}</th>
                  <th className="px-3 py-2 font-semibold">{copy.connectorsAvailability}</th>
                  <th className="px-3 py-2 font-semibold">{copy.connectorsCapabilities}</th>
                  <th className="px-3 py-2 font-semibold">{copy.connectorsConfigured}</th>
                  <th className="px-3 py-2 font-semibold">{copy.connectorsReadOnly}</th>
                </tr>
              </thead>
              <tbody>
                {data.connectors.map((row) => (
                  <tr key={row.key} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 font-medium">{row.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{kindLabel(row.kind, locale)}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{row.availability ?? "—"}</td>
                    <td className="px-3 py-2">
                      <span className="flex flex-wrap gap-1">
                        {row.capabilities.map((capability) => (
                          <span key={capability} className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{capability}</span>
                        ))}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${row.configured ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>
                        {row.configured ? copy.connectorsEnvSet : copy.connectorsEnvMissing}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{row.readOnly ? copy.platformOn : copy.platformOff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {smtpEditor}

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.connectorsEnvKeys}</h2>
        <div className="paper mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{copy.value}</th>
                <th className="px-3 py-2 font-semibold">{copy.dataStatus}</th>
              </tr>
            </thead>
            <tbody>
              {data.envKeys.map((row) => (
                <tr key={row.key} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">{row.key}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${row.set ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>
                      {row.set ? copy.connectorsEnvSet : copy.connectorsEnvMissing}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
