import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { ConsentPurposeRow } from "@/lib/admin/security"

/** Consent state by purpose: how many granted, how many revoked, which text versions. No identities. */
export function SecurityView({ locale, purposes, error }: { locale: AdminLocale; purposes: ConsentPurposeRow[]; error: string | null }) {
  const copy = adminCopy(locale)
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.securityTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.securitySubtitle}</p>
      </header>

      {error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${error}`}</p> : null}

      <section className="mt-5">
        <h2 className="text-sm font-bold">{copy.securityConsents}</h2>
        {purposes.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.securityNoConsents}</p>
        ) : (
          <div className="paper mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">{copy.securityPurposes}</th>
                  <th className="px-3 py-2 font-semibold">{copy.securityGranted}</th>
                  <th className="px-3 py-2 font-semibold">{copy.securityRevoked}</th>
                  <th className="px-3 py-2 font-semibold">{copy.securityTermsVersion}</th>
                </tr>
              </thead>
              <tbody>
                {purposes.map((row) => (
                  <tr key={row.purpose} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 font-medium">{row.purpose}</td>
                    <td className="px-3 py-2 tabular-nums text-emerald-600 dark:text-emerald-400">{row.granted}</td>
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.revoked}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{row.versions.join(", ") || "—"}</td>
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
