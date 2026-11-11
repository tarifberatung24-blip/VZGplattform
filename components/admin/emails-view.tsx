import { KpiCard } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { EmailsResult } from "@/lib/admin/emails"

/**
 * Outbound mail configuration and notification volume. Configuration is shown as
 * "configured / missing variable names" — never a host, a sender or a key.
 */
export function EmailsView({ locale, data }: { locale: AdminLocale; data: EmailsResult }) {
  const copy = adminCopy(locale)

  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.emailsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.emailsSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.emailsNote}</p>
      </header>

      {data.notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.emailsSmtp} value={data.smtpConfigured ? copy.platformOn : copy.platformOff} tone={data.smtpConfigured ? "good" : "warn"} />
        <KpiCard label={copy.emailsGoogle} value={data.googleConfigured ? copy.platformOn : copy.platformOff} tone={data.googleConfigured ? "good" : "warn"} />
        <KpiCard label={copy.emailsConnections} value={data.connections} />
        <KpiCard label={copy.emailsOptedOut} value={data.preferencesOptedOut} />
      </div>

      {!data.smtpConfigured && data.smtpMissing.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-sm font-bold">{copy.emailsSmtpMissing}</h2>
          <ul className="paper mt-3 divide-y divide-border">
            {data.smtpMissing.map((name) => (
              <li key={name} className="px-3 py-2 font-mono text-xs">{name}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.emailsNotifications}</h2>
        {data.notifications.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.emailsNone}</p>
        ) : (
          <div className="paper mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">{copy.emailsKind}</th>
                  <th className="px-3 py-2 font-semibold">{copy.emailsTotal}</th>
                  <th className="px-3 py-2 font-semibold">{copy.emailsUnread}</th>
                  <th className="px-3 py-2 font-semibold">{copy.emailsPending}</th>
                </tr>
              </thead>
              <tbody>
                {data.notifications.map((row) => (
                  <tr key={row.kind} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 font-mono text-xs">{row.kind}</td>
                    <td className="px-3 py-2 tabular-nums">{row.total}</td>
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.unread}</td>
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.pendingEmail}</td>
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
