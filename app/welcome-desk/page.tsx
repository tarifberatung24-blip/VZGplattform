import Link from "next/link"
import {
  ArrowRight,
  Building2,
  Check,
  ClipboardCheck,
  Database,
  FileCheck2,
  Lock,
  MessageCircleQuestion,
  Gauge,
  Sparkles,
  ShieldAlert,
  UserCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { localizedPath } from "@/lib/i18n/routing"
import { requestLocale } from "@/lib/i18n/server-locale"
import { publicPageMetadata } from "@/lib/seo/public-pages"
import { welcomeDeskCopy, type WelcomeDeskCopy } from "@/lib/welcome-desk/copy"

/**
 * The public EU-Workforce Welcome Desk page.
 *
 * It lives at `app/welcome-desk/page.tsx`, not under `app/[locale]`, because the
 * localized catch-all renders every entry in its `pages` map as a bare `<Page />`
 * with no props. Locale therefore comes from `requestLocale()`, which reads the
 * `x-locale` header the proxy sets from the route segment — the same resolution
 * `app/service-center` and `app/pricing` use.
 *
 * The page is a public B2B offer page: one location, up to 15 people, 30 days.
 * It carries the offer, the boundaries and the legal frame as copy, and its
 * strings live in `lib/welcome-desk/copy.ts` so the `i18n:hardcoded` scanner does
 * not have to guess at bilingual literals in the page body.
 */
export async function generateMetadata() {
  return publicPageMetadata("/welcome-desk", await requestLocale())
}

const includedIcons = [ClipboardCheck, FileCheck2, MessageCircleQuestion, Gauge, Check] as const
const audienceIcons = [Building2, Gauge, FileCheck2, ClipboardCheck] as const
const dataIcons = [Database, Sparkles, Lock, UserCheck] as const

function SectionHeading({ title, intro, id }: { title: string; intro: string; id: string }) {
  return (
    <header className="max-w-2xl">
      <h2 id={id} className="text-2xl font-bold tracking-tight sm:text-3xl">
        <BrandText text={title} />
      </h2>
      <p className="mt-3 text-pretty leading-7 text-muted-foreground">
        <BrandText text={intro} />
      </p>
    </header>
  )
}

export default async function WelcomeDeskPage() {
  const locale = await requestLocale()
  const copy: WelcomeDeskCopy = welcomeDeskCopy[locale]

  return (
    <main className="min-h-screen bg-background pb-20 pt-24 text-foreground md:pt-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Link href={localizedPath("/", locale)} className="text-sm text-muted-foreground hover:text-foreground">
          {copy.back}
        </Link>

        <header className="mx-auto mt-8 max-w-3xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            <BrandText text={copy.eyebrow} official />
          </p>
          <h1 className="mt-2 text-balance text-3xl font-black tracking-[-0.03em] sm:text-5xl">
            <BrandText text={copy.title} />
          </h1>
          <p className="mt-4 text-pretty leading-8 text-muted-foreground">
            <BrandText text={copy.intro} />
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href={localizedPath("/contact", locale)}>
                {copy.ctaPrimary}
                <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={localizedPath("/service-center", locale)}>{copy.ctaSecondary}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={localizedPath("/welcome-desk/standort", locale)}>{copy.ctaSite}</Link>
            </Button>
          </div>
        </header>

        <section className="mt-20" aria-labelledby="welcome-desk-audience">
          <SectionHeading id="welcome-desk-audience" title={copy.audience.title} intro={copy.audience.intro} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.audience.items.map((item, index) => {
              const Icon = audienceIcons[index] ?? Building2
              return (
                <article key={item.title} className="paper flex h-full flex-col gap-3 p-6">
                  <Icon className="size-5 text-primary" aria-hidden="true" />
                  <h3 className="text-base font-bold">
                    <BrandText text={item.title} />
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    <BrandText text={item.body} />
                  </p>
                </article>
              )
            })}
          </div>
        </section>

        <section className="mt-20" aria-labelledby="welcome-desk-included">
          <SectionHeading id="welcome-desk-included" title={copy.included.title} intro={copy.included.intro} />
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {copy.included.items.map((item, index) => {
              const Icon = includedIcons[index] ?? Check
              return (
                <article key={item.title} className="paper flex h-full items-start gap-4 p-6">
                  <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold">
                      <BrandText text={item.title} />
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      <BrandText text={item.body} />
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <section className="mt-20" aria-labelledby="welcome-desk-process">
          <SectionHeading id="welcome-desk-process" title={copy.process.title} intro={copy.process.intro} />
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {copy.process.steps.map((step, index) => (
              <li key={step} className="paper flex items-start gap-3 p-5">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-sm leading-6">
                  <BrandText text={step} />
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-20" aria-labelledby="welcome-desk-pilot">
          <div className="paper grid gap-8 p-8 md:grid-cols-2 md:p-10">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                {copy.pilot.badge}
              </span>
              <h2 id="welcome-desk-pilot" className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                <BrandText text={copy.pilot.title} />
              </h2>
              <p className="mt-3 leading-7 text-muted-foreground">
                <BrandText text={copy.pilot.intro} />
              </p>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-4xl font-black tracking-tight">{copy.pilot.price}</span>
                <span className="text-sm text-muted-foreground">{copy.pilot.unit}</span>
              </p>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                <BrandText text={copy.pilot.note} />
              </p>
            </div>
            <ul className="flex flex-col gap-3 self-center">
              {copy.pilot.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-3 text-sm leading-6">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    <BrandText text={bullet} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-20" aria-labelledby="welcome-desk-data">
          <SectionHeading id="welcome-desk-data" title={copy.data.title} intro={copy.data.intro} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.data.items.map((item, index) => {
              const Icon = dataIcons[index] ?? Lock
              return (
                <article key={item.title} className="paper flex h-full flex-col gap-3 p-6">
                  <Icon className="size-5 text-primary" aria-hidden="true" />
                  <h3 className="text-base font-bold">
                    <BrandText text={item.title} />
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    <BrandText text={item.body} />
                  </p>
                </article>
              )
            })}
          </div>
        </section>

        <section className="mt-20" aria-labelledby="welcome-desk-metrics">
          <SectionHeading id="welcome-desk-metrics" title={copy.metrics.title} intro={copy.metrics.intro} />
          <div className="mt-8 overflow-hidden rounded-sm border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <tbody>
                {copy.metrics.items.map((item) => (
                  <tr key={item.label} className="border-b border-border last:border-b-0">
                    <th scope="row" className="w-1/2 px-4 py-3 font-medium">
                      <BrandText text={item.label} />
                    </th>
                    <td className="px-4 py-3 text-muted-foreground">
                      <BrandText text={item.measure} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-20" aria-labelledby="welcome-desk-boundaries">
          <SectionHeading id="welcome-desk-boundaries" title={copy.boundaries.title} intro={copy.boundaries.intro} />
          <ul className="mt-8 grid gap-3 md:grid-cols-2">
            {copy.boundaries.items.map((item) => (
              <li key={item} className="paper flex items-start gap-3 p-5 text-sm leading-6">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                <span>
                  <BrandText text={item} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-20" aria-labelledby="welcome-desk-legal">
          <SectionHeading id="welcome-desk-legal" title={copy.legal.title} intro={copy.legal.intro} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {copy.legal.items.map((item) => (
              <article key={item.title} className="paper flex flex-col gap-2 p-6">
                <h3 className="text-sm font-bold uppercase tracking-[0.08em] text-primary">{item.title}</h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  <BrandText text={item.body} />
                </p>
              </article>
            ))}
          </div>
        </section>

        <aside className="paper paper-note mt-16 p-6 text-sm leading-6">
          <BrandText text={copy.notice} official />
        </aside>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link href={localizedPath("/contact", locale)}>
              {copy.ctaPrimary}
              <ArrowRight className="ml-1 size-4" />
            </Link>
          </Button>
        </div>
      </div>
    </main>
  )
}
