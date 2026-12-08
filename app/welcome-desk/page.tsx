import type { ReactNode } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Building2,
  Check,
  ClipboardCheck,
  Database,
  FileCheck2,
  Gauge,
  Lock,
  MessageCircleQuestion,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { localizedPath } from "@/lib/i18n/routing"
import { requestLocale } from "@/lib/i18n/server-locale"
import { publicPageMetadata } from "@/lib/seo/public-pages"
import { welcomeDeskCopy, type WelcomeDeskCopy } from "@/lib/welcome-desk/copy"
import "./welcome-desk-landing.css"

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
    <header className="wd-section-heading">
      <h2 id={id} className="text-2xl font-bold tracking-tight sm:text-3xl">
        <BrandText text={title} />
      </h2>
      <p className="mt-4 text-pretty leading-7 text-muted-foreground">
        <BrandText text={intro} />
      </p>
    </header>
  )
}

/*
  From Uiverse.io by SachinKumar666 - https://uiverse.io/SachinKumar666/new-donkey-55
  MIT License, Copyright (c) SachinKumar666 (Sachin Kumar)
*/
function WdUiverseCard({
  children,
  className,
  visual,
}: {
  children: ReactNode
  className?: string
  visual?: React.ReactNode
}) {
  const classes = ["wd-uiverse-card", className].filter(Boolean).join(" ")
  return (
    <article className={classes} tabIndex={0}>
      <div className="wd-uiverse-card__shine" aria-hidden="true" />
      <div className="wd-uiverse-card__glow" aria-hidden="true" />
      <div className="wd-uiverse-card__content">
        {visual ? (
          <div className="wd-uiverse-card__visual" aria-hidden="true">
            {visual}
          </div>
        ) : null}
        {children}
      </div>
    </article>
  )
}

export default async function WelcomeDeskPage() {
  const locale = await requestLocale()
  const copy: WelcomeDeskCopy = welcomeDeskCopy[locale]

  return (
    <main className="welcome-desk-landing pb-24 pt-24 text-foreground md:pt-28">
      <div className="wd-page-inner mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Link href={localizedPath("/", locale)} className="wd-back-link">
          {copy.back}
        </Link>

        <header className="wd-hero-shell wd-glass-panel">
          <span className="wd-hero-orb wd-hero-orb--a" aria-hidden="true" />
          <span className="wd-hero-orb wd-hero-orb--b" aria-hidden="true" />
          <div className="wd-hero-body">
            <p className="wd-eyebrow mx-auto w-fit">
              <BrandText text={copy.eyebrow} official />
            </p>
            <h1 className="mt-4 text-balance text-3xl font-black tracking-[-0.03em] sm:text-5xl">
              <BrandText text={copy.title} />
            </h1>
            <p className="mt-4 text-pretty text-base leading-8 text-muted-foreground sm:text-lg">
              <BrandText text={copy.intro} />
            </p>
            <div className="wd-cta-band">
              <Button asChild size="lg" className="wd-cta-primary min-h-11 w-full sm:w-auto">
                <Link href={localizedPath("/contact", locale)}>
                  {copy.ctaPrimary}
                  <ArrowRight className="ml-1 size-4" aria-hidden="true" />
                </Link>
              </Button>
              <div className="wd-cta-secondary w-full sm:w-auto">
                <Button asChild size="lg" variant="outline" className="wd-glass-btn min-h-11 w-full sm:w-auto">
                  <Link href={localizedPath("/service-center", locale)}>{copy.ctaSecondary}</Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="wd-glass-btn min-h-11 w-full sm:w-auto">
                  <Link href={localizedPath("/welcome-desk/standort", locale)}>{copy.ctaSite}</Link>
                </Button>
              </div>
            </div>
          </div>
        </header>

        <section className="wd-section" aria-labelledby="welcome-desk-audience">
          <SectionHeading id="welcome-desk-audience" title={copy.audience.title} intro={copy.audience.intro} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.audience.items.map((item, index) => {
              const Icon = audienceIcons[index] ?? Building2
              return (
                <WdUiverseCard
                  key={item.title}
                  className="h-full"
                  visual={<Icon className="size-5 text-primary" />}
                >
                  <div className="wd-uiverse-card__text">
                    <h3 className="wd-uiverse-card__title text-base">
                      <BrandText text={item.title} />
                    </h3>
                    <p className="wd-uiverse-card__description">
                      <BrandText text={item.body} />
                    </p>
                  </div>
                </WdUiverseCard>
              )
            })}
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-included">
          <SectionHeading id="welcome-desk-included" title={copy.included.title} intro={copy.included.intro} />
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {copy.included.items.map((item, index) => {
              const Icon = includedIcons[index] ?? Check
              return (
                <WdUiverseCard
                  key={item.title}
                  className="wd-uiverse-card--row h-full"
                  visual={<Icon className="size-5 text-primary" />}
                >
                  <div className="wd-uiverse-card__text min-w-0">
                    <h3 className="wd-uiverse-card__title text-base">
                      <BrandText text={item.title} />
                    </h3>
                    <p className="wd-uiverse-card__description">
                      <BrandText text={item.body} />
                    </p>
                  </div>
                </WdUiverseCard>
              )
            })}
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-process">
          <SectionHeading id="welcome-desk-process" title={copy.process.title} intro={copy.process.intro} />
          <ol className="wd-process">
            {copy.process.steps.map((step, index) => (
              <li key={step} className="wd-process-item">
                {index < copy.process.steps.length - 1 ? (
                  <span className="wd-process-line" aria-hidden="true" />
                ) : null}
                <WdUiverseCard
                  className="wd-uiverse-card--process h-full"
                  visual={
                    <span className="wd-process-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  }
                >
                  <p className="wd-uiverse-card__description wd-uiverse-card__description--step">
                    <BrandText text={step} />
                  </p>
                </WdUiverseCard>
              </li>
            ))}
          </ol>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-pilot">
          <div className="wd-corner-panel grid gap-8 md:grid-cols-2">
            <span className="wd-corner wd-corner--tl" aria-hidden="true" />
            <span className="wd-corner wd-corner--br" aria-hidden="true" />
            <div>
              <span className="wd-pilot-badge">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                {copy.pilot.badge}
              </span>
              <h2 id="welcome-desk-pilot" className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                <BrandText text={copy.pilot.title} />
              </h2>
              <p className="mt-4 leading-7 text-muted-foreground">
                <BrandText text={copy.pilot.intro} />
              </p>
              <p className="mt-8 flex flex-wrap items-baseline gap-2">
                <span className="text-4xl font-black tracking-tight text-primary">{copy.pilot.price}</span>
                <span className="text-sm text-muted-foreground">{copy.pilot.unit}</span>
              </p>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                <BrandText text={copy.pilot.note} />
              </p>
            </div>
            <ul className="flex flex-col gap-4 self-center">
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

        <section className="wd-section" aria-labelledby="welcome-desk-data">
          <SectionHeading id="welcome-desk-data" title={copy.data.title} intro={copy.data.intro} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.data.items.map((item, index) => {
              const Icon = dataIcons[index] ?? Lock
              return (
                <WdUiverseCard
                  key={item.title}
                  className="h-full"
                  visual={<Icon className="size-5 text-primary" />}
                >
                  <div className="wd-uiverse-card__text">
                    <h3 className="wd-uiverse-card__title text-base">
                      <BrandText text={item.title} />
                    </h3>
                    <p className="wd-uiverse-card__description">
                      <BrandText text={item.body} />
                    </p>
                  </div>
                </WdUiverseCard>
              )
            })}
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-metrics">
          <SectionHeading id="welcome-desk-metrics" title={copy.metrics.title} intro={copy.metrics.intro} />
          <div className="wd-glass-table-wrap">
            <table className="w-full border-collapse text-left text-sm">
              <tbody>
                {copy.metrics.items.map((item) => (
                  <tr key={item.label} className="border-b border-border/60 last:border-b-0">
                    <th scope="row" className="w-1/2 px-4 py-4 font-medium sm:px-6">
                      <BrandText text={item.label} />
                    </th>
                    <td className="px-4 py-4 text-muted-foreground sm:px-6">
                      <BrandText text={item.measure} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-boundaries">
          <SectionHeading id="welcome-desk-boundaries" title={copy.boundaries.title} intro={copy.boundaries.intro} />
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {copy.boundaries.items.map((item) => (
              <li key={item}>
                <WdUiverseCard
                  className="wd-uiverse-card--row h-full"
                  visual={<ShieldAlert className="size-4 text-destructive" />}
                >
                  <p className="wd-uiverse-card__description text-sm leading-6">
                    <BrandText text={item} />
                  </p>
                </WdUiverseCard>
              </li>
            ))}
          </ul>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-legal">
          <SectionHeading id="welcome-desk-legal" title={copy.legal.title} intro={copy.legal.intro} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {copy.legal.items.map((item) => (
              <WdUiverseCard key={item.title} className="h-full" visual={<span className="wd-uiverse-card__visual-mark" />}>
                <div className="wd-uiverse-card__text">
                  <h3 className="wd-uiverse-card__title text-sm font-bold uppercase tracking-[0.08em] text-primary">
                    {item.title}
                  </h3>
                  <p className="wd-uiverse-card__description text-sm leading-6">
                    <BrandText text={item.body} />
                  </p>
                </div>
              </WdUiverseCard>
            ))}
          </div>
        </section>

        <aside className="wd-glass-note text-sm leading-6">
          <BrandText text={copy.notice} official />
        </aside>

        <div className="mt-16 flex justify-center">
          <Button asChild size="lg" className="wd-cta-primary min-h-11 w-full max-w-md sm:w-auto">
            <Link href={localizedPath("/contact", locale)}>
              {copy.ctaPrimary}
              <ArrowRight className="ml-1 size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </main>
  )
}