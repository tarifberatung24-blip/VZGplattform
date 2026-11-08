import Link from "next/link"
import { Check, Minus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { localizedPath } from "@/lib/i18n/routing"
import type { Locale } from "@/lib/i18n/dictionaries"
import { pricingCopy, type PricingCopy } from "@/lib/commercial/pricing-copy"
import {
  COMMERCIAL_TIERS,
  ENTITLEMENT_FEATURES,
  ENTITLEMENT_KEYS,
  type EntitlementLimit,
} from "@/lib/commercial/plans"

/**
 * The pricing table.
 *
 * Server component. It shows what each tier includes and never an amount: every
 * price reads "on request" because the catalog carries none. A limit is rendered
 * as its number, as "unlimited", or as a dash — a capability the tier does not
 * have is a dash, never a zero that could be read as a measured quota.
 */

function limitLabel(limit: EntitlementLimit, copy: PricingCopy): string {
  if (limit === null) return "—"
  if (limit === "unlimited") return copy.unlimited
  return String(limit)
}

export function PricingTable({ locale }: { locale: Locale }) {
  const copy = pricingCopy[locale]
  const l = (path: string) => localizedPath(path, locale)

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {COMMERCIAL_TIERS.map((tier) => (
        <section key={tier.id} className="flex flex-col rounded-2xl border border-border/80 bg-card p-6 shadow-[0_8px_30px_-24px_hsl(var(--foreground)/.35)]">
          <h2 className="text-lg font-semibold tracking-tight">{tier.name}</h2>
          <p className="mt-2 min-h-[3rem] text-sm text-muted-foreground">{tier.summary[locale]}</p>

          <p className="mt-4 text-2xl font-semibold tracking-tight">{copy.priceOnRequest}</p>
          <p className="mt-1 text-xs text-muted-foreground">{copy.monthly} · {copy.annual}</p>

          <Button asChild className="mt-5">
            <Link href={l("/contact")}>{copy.contactSales}</Link>
          </Button>

          <div className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{copy.entitlementsHeading}</h3>
            <ul className="mt-3 space-y-2">
              {ENTITLEMENT_KEYS.map((key) => (
                <li key={key} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{copy.entitlementLabels[key]}</span>
                  <span className="font-medium">{limitLabel(tier.entitlements[key], copy)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{copy.featuresHeading}</h3>
            <ul className="mt-3 space-y-2">
              {ENTITLEMENT_FEATURES.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm">
                  {tier.features[feature] ? (
                    <Check className="size-4 shrink-0 text-emerald-600" aria-label={copy.included} />
                  ) : (
                    <Minus className="size-4 shrink-0 text-muted-foreground" aria-label={copy.notIncluded} />
                  )}
                  <span className={tier.features[feature] ? "" : "text-muted-foreground"}>{copy.featureLabels[feature]}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  )
}
