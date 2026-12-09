import { KpiCard } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { CommercialResult } from "@/lib/admin/commercial"

function limitLabel(limit: number | "unlimited" | null, copy: ReturnType<typeof adminCopy>): string {
  if (limit === null) return copy.commercialLimitNone
  if (limit === "unlimited") return copy.commercialLimitUnlimited
  return String(limit)
}

/** The plan catalog, as declared in code. No price is shown because none exists. */
export function CommercialView({ locale, data }: { locale: AdminLocale; data: CommercialResult }) {
  const copy = adminCopy(locale)
  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.commercialTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.commercialSubtitle}</p>
      </header>

      <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.commercialNoPrices}</p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiCard label={copy.commercialTiers} value={data.tiers.length} />
        <KpiCard label={copy.commercialEntitlements} value={data.entitlementKeys.length} />
        <KpiCard label={copy.commercialSubscriptions} value={data.subscriptionCount ?? "—"} hint={copy.commercialNoSubscriptions} />
      </div>

      {data.tiers.map((tier) => (
        <section key={tier.id} className="paper mt-5 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-bold">{tier.name}</h2>
            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              {copy.commercialPrice}: {copy.commercialPriceOnRequest}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{tier.summary[locale]}</p>

          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.commercialEntitlements}</h3>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
            {data.entitlementKeys.map((key) => (
              <div key={key} className="flex items-center justify-between gap-2">
                <dt className="truncate text-muted-foreground">{key}</dt>
                <dd className="tabular-nums font-medium">{limitLabel(tier.entitlements[key], copy)}</dd>
              </div>
            ))}
          </dl>

          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.commercialFeatures}</h3>
          <ul className="mt-2 flex flex-wrap gap-2 text-xs">
            {data.featureKeys.map((key) => (
              <li key={key} className={`rounded-full px-2 py-0.5 font-medium ${tier.features[key] ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>
                {key}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
