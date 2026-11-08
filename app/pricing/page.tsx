import { PricingTable } from "@/components/commercial/pricing-table"
import { requestLocale } from "@/lib/i18n/server-locale"
import { pricingCopy } from "@/lib/commercial/pricing-copy"

/**
 * The public pricing page.
 *
 * It lives at `app/pricing/page.tsx`, not under `app/[locale]`, because the
 * localized catch-all renders every entry in its `pages` map as a bare `<Page />`
 * with no props. Locale therefore comes from `requestLocale()`, which reads the
 * `x-locale` header the proxy sets from the route segment — the same resolution
 * `app/service-center` uses.
 *
 * The page is public on purpose: a visitor should be able to see what each tier
 * includes before signing up. It shows no price, because the catalog carries none.
 */
export default async function PricingPage() {
  const locale = await requestLocale()
  const copy = pricingCopy[locale]

  return (
    <main className="min-h-screen bg-background pb-20 pt-24 text-foreground md:pt-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <header className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{copy.eyebrow}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{copy.title}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{copy.intro}</p>
        </header>

        <PricingTable locale={locale} />

        <div className="mx-auto mt-10 max-w-2xl space-y-2 text-center text-xs text-muted-foreground">
          <p>{copy.billingNote}</p>
          <p>{copy.consentNote}</p>
        </div>
      </div>
    </main>
  )
}
