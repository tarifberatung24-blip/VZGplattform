import { KpiCard } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { ApiResult } from "@/lib/admin/api"

const METHOD_TONE: Record<string, string> = {
  GET: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  POST: "bg-primary/10 text-primary",
  PUT: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  PATCH: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  DELETE: "bg-destructive/10 text-destructive",
}

/** The generated route catalog. No invented call counts — see the note in the loader. */
export function ApiView({ locale, data }: { locale: AdminLocale; data: ApiResult }) {
  const copy = adminCopy(locale)

  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.apiTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.apiSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.apiNote}</p>
      </header>

      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.apiRoutes} value={data.routes.length} />
        <KpiCard label={copy.apiEndpoints} value={data.endpoints} />
        <KpiCard label={copy.apiAreas} value={data.areas.length} />
        <KpiCard label={copy.readOnly} value="—" />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.apiAreas}</h2>
        <div className="paper mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{copy.apiArea}</th>
                <th className="px-3 py-2 font-semibold">{copy.apiRoutes}</th>
                <th className="px-3 py-2 font-semibold">{copy.apiEndpoints}</th>
              </tr>
            </thead>
            <tbody>
              {data.areas.map((area) => (
                <tr key={area.area} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">{area.area}</td>
                  <td className="px-3 py-2 tabular-nums">{area.routes}</td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{area.endpoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.apiRoutes}</h2>
        {data.routes.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.apiEmpty}</p>
        ) : (
          <div className="paper mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">{copy.apiPath}</th>
                  <th className="px-3 py-2 font-semibold">{copy.apiMethods}</th>
                  <th className="px-3 py-2 font-semibold">{copy.apiSummary}</th>
                </tr>
              </thead>
              <tbody>
                {data.routes.map((route) => (
                  <tr key={route.path} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-2 font-mono text-xs">{route.path}</td>
                    <td className="px-3 py-2">
                      <span className="flex flex-wrap gap-1">
                        {route.methods.map((method) => (
                          <span key={method} className={`rounded px-1.5 py-0.5 font-mono text-xs ${METHOD_TONE[method] ?? "bg-muted text-muted-foreground"}`}>
                            {method}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{route.summary || "—"}</td>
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
