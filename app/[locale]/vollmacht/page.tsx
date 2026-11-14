import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Check, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { vollmachtCopy } from "@/lib/horizon/vollmacht/copy"
import { campaignAttributionFromParams } from "@/lib/horizon/vollmacht/campaign-attribution"
import { CampaignVisitTracker } from "@/components/vollmacht/campaign-visit-tracker"
import { isLocale } from "@/lib/i18n/dictionaries"
import { absoluteUrl } from "@/lib/seo/site"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: rawLocale } = await params
  const locale = isLocale(rawLocale) ? rawLocale : "bg"
  const copy = vollmachtCopy[locale]
  const path = `/${locale}/vollmacht`
  return {
    title: copy.title,
    description: copy.description,
    keywords: copy.keywords,
    alternates: { canonical: absoluteUrl(path), languages: { bg: absoluteUrl("/bg/vollmacht"), de: absoluteUrl("/de/vollmacht") } },
    openGraph: { title: copy.title, description: copy.description, url: absoluteUrl(path), type: "website" },
  }
}

type VollmachtLandingProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function VollmachtLandingPage({ params, searchParams }: VollmachtLandingProps) {
  const [{ locale: rawLocale }, rawSearch] = await Promise.all([params, searchParams])
  const locale = isLocale(rawLocale) ? rawLocale : "bg"
  const copy = vollmachtCopy[locale]
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: copy.faqQuestion, acceptedAnswer: { "@type": "Answer", text: copy.faqAnswer } }] }
  const search = new URLSearchParams()
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "ref_group"]) {
    const value = rawSearch[key]
    if (typeof value === "string") search.set(key, value)
  }
  const attribution = campaignAttributionFromParams(search)
  const signupParams = new URLSearchParams({ next: `/${locale}/konto/vollmacht` })
  for (const [key, value] of Object.entries(attribution)) if (value) signupParams.set(key === "referral_group" ? "ref_group" : key, value)
  const signupHref = `/${locale}/auth/sign-up?${signupParams.toString()}`

  return (
    <main className="min-h-screen bg-background text-foreground">
      <CampaignVisitTracker locale={locale} />
      <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        <section className="relative overflow-hidden rounded-[2rem] border border-border bg-card p-7 shadow-sm sm:p-12">
          <div className="relative max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary"><Check className="size-4" aria-hidden="true" />{copy.freeLabel}</p>
            <h1 className="mt-6 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">{copy.title}</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">{copy.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg"><Link href={signupHref}>{copy.start}<ArrowRight className="ml-2 size-4" aria-hidden="true" /></Link></Button>
              <Link className="text-sm font-medium text-primary hover:underline" href={`/${locale}/auth/login?next=${encodeURIComponent(`/${locale}/konto/vollmacht`)}`}>{copy.loginLink}</Link>
            </div>
          </div>
        </section>
        <section className="mt-8 grid gap-4 sm:grid-cols-3" aria-label={copy.title}>
          {[0, 1, 2].map((item) => <div key={item} className="paper flex gap-3 p-5"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" /><p className="text-sm leading-6 text-muted-foreground">{[copy.faqAnswer, copy.disclaimer, copy.freeLabel][item]}</p></div>)}
        </section>
        <nav className="mt-8 rounded-2xl border border-border p-5" aria-label={copy.resourcesTitle}>
          <h2 className="font-semibold">{copy.resourcesTitle}</h2>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            <Link className="text-primary hover:underline" href={`/${locale}/documents`}>{copy.documentsLink}</Link>
            <Link className="text-primary hover:underline" href={`/${locale}/learning-center`}>{copy.learningLink}</Link>
          </div>
        </nav>
        <section className="mt-10 paper p-6 sm:p-8" aria-labelledby="vollmacht-faq-title">
          <h2 id="vollmacht-faq-title" className="text-2xl font-semibold">{copy.faqTitle}</h2>
          <h3 className="mt-5 font-medium">{copy.faqQuestion}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.faqAnswer}</p>
          <p className="mt-5 border-t border-border pt-4 text-sm leading-6 text-muted-foreground">{copy.disclaimer}</p>
        </section>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, "\\u003c") }} />
      </div>
    </main>
  )
}
