"use client"

import Link from "next/link"
import { useEffect, useState, type PointerEvent } from "react"
import {
  ArrowRight,
  CalendarClock,
  Check,
  FileSearch,
  FileText,
  FolderOpen,
  Globe2,
  LayoutDashboard,
  LockKeyhole,
  Mail,
  Radar,
  ReceiptText,
  Scale,
  ScanLine,
  ScanText,
  Send,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { SERVICE_CENTER_PATH } from "@/lib/service-center/catalog"
import { premiumHomeCopy, type HomeFeatureId, type PlatformNodeId } from "@/lib/home/premium-copy"
import { ControlTowerArt } from "@/components/marketing/control-tower-art"
import { FlipCard, FrameCard } from "@/components/marketing/feature-card-variants"
import type { BrandImage } from "@/components/brand/brand-picture"

/** Card style: the flip cards with photos (default), or the glass cards / frame demo via `/?cards=glass|frame`. */
export type FeatureCardStyle = "glass" | "frame" | "flip"

/**
 * Where each feature card leads. Every path is a live route (see `proxy.ts`):
 * the letter inbox with the camera scanner, the case workspace that reads
 * documents and lists missing facts, the 2025 tax questionnaire and the
 * contracts page that runs HORIZON Radar.
 */
const featureRoutes: Record<HomeFeatureId, string> = {
  scanner: "/documents",
  intelligence: "/guide",
  tower: "/control-tower",
  tax: "/steuer",
  radar: "/vertraege",
}

/**
 * Front photos of the flip cards. Interim: the owner's scanner photo and two existing
 * brand photos; the other cards show their icon until their own photos are added.
 */
const featureImages: Partial<Record<HomeFeatureId, BrandImage>> = {
  scanner: "scanner-letter",
  intelligence: "scanner-letter",
  tax: "tax-benefits-dark",
}

/** Light-theme daylight photos (style: Berlin daylight, like the light hero). */
const featureLightImages: Partial<Record<HomeFeatureId, BrandImage>> = {
  scanner: "scanner-daylight",
  intelligence: "scanner-daylight",
  tax: "tax-benefits-light",
  radar: "radar-daylight",
}

/** Crop of a photo in the square card: Scanner shows the phone (right), Document Intelligence the laptop and documents (left), Tax the laptop screen (centre). Control Tower has drawn artwork (`ControlTowerArt`) instead of a photo. */
const featureImagePosition: Partial<Record<HomeFeatureId, string>> = {
  intelligence: "0% 50%",
  tax: "44% 50%",
}

const featureIcons: Record<HomeFeatureId, LucideIcon> = {
  scanner: ScanLine,
  intelligence: FileSearch,
  tower: LayoutDashboard,
  tax: ReceiptText,
  radar: Radar,
}

/** The user's own Gmail connection (send-only OAuth). */
const EMAIL_CONNECT_PATH = "/konto/integrationen/email"
const CONTROL_TOWER_PATH = "/control-tower"
const CASE_START_PATH = "/guide"

const platformIcons: Record<PlatformNodeId, LucideIcon> = {
  documents: FileText,
  analysis: ScanText,
  cases: FolderOpen,
  deadlines: CalendarClock,
  approval: UserCheck,
  email: Send,
}

/** Cursor spotlight: the card reads --mx/--my (see `.spot-card` in globals.css). */
function trackPointer(event: PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`)
}

const trustIcons = { gdpr: ShieldCheck, hosting: Globe2, encryption: LockKeyhole, preparation: Scale } as const

const ctaLink =
  "inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--primary-text)] underline-offset-4 hover:underline focus-visible:underline"

/**
 * The five HORIZON features, the "everything is connected" platform block and
 * the trust strip.
 *
 * Exactly five feature cards; the case assistant and the control tower are
 * not cards of their own but the platform block below them. Each card links
 * to the route that does what the card says (see `featureRoutes`); the copy
 * and its limits are documented in `lib/home/premium-copy.ts`.
 */
export function HomeDoors() {
  const { locale } = useLanguage()
  // Demo switch, read after mount so the page itself stays static.
  const [cardStyle, setCardStyle] = useState<FeatureCardStyle>("flip")
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("cards")
    if (value === "glass" || value === "frame" || value === "flip") setCardStyle(value)
  }, [])
  const copy = premiumHomeCopy[locale]

  return (
    <section className="home-flow relative overflow-hidden px-5 py-24 text-foreground sm:px-10 lg:px-16 lg:py-32" aria-labelledby="home-doors-title">
      <div className="relative mx-auto max-w-[1200px]">
        <header className="mx-auto max-w-4xl text-center">
          <p className="text-sm font-medium text-muted-foreground">
            <BrandText text={copy.featuresBrand} official />
          </p>
          <h2 id="home-doors-title" className="mt-4 text-balance font-display text-[clamp(2rem,4.2vw,3.4rem)] font-light leading-[1.08] tracking-[-0.03em] text-foreground">
            {copy.featuresTitle}
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-foreground/85">{copy.featuresLead}</p>
          <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-muted-foreground"><BrandText text={copy.featuresIntro} /></p>
        </header>

        <ul className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {copy.features.map((feature) => {
            const Icon = featureIcons[feature.id]
            const headingId = `home-feature-${feature.id}`
            return (
              <li key={feature.id} className={feature.points ? "md:col-span-2 lg:col-span-1 lg:row-span-2" : undefined}>
                {cardStyle !== "glass" ? (
                  (() => {
                    const Card = cardStyle === "frame" ? FrameCard : FlipCard
                    return (
                      <Card
                        feature={feature}
                        Icon={Icon}
                        href={localizedPath(featureRoutes[feature.id], locale)}
                        emailHref={localizedPath(EMAIL_CONNECT_PATH, locale)}
                        headingId={headingId}
                        image={featureImages[feature.id]}
                        lightImage={featureLightImages[feature.id]}
                        imagePosition={featureImagePosition[feature.id]}
                        art={feature.id === "tower" ? <ControlTowerArt /> : undefined}
                      />
                    )
                  })()
                ) : (
                <article
                  aria-labelledby={headingId}
                  onPointerMove={trackPointer}
                  className="glass-card spot-card flex h-full flex-col p-6 sm:p-7"
                >
                  <div className="relative flex items-center gap-3">
                    <span className="quick-action-orb size-11 shrink-0" aria-hidden="true">
                      <Icon className="size-5" />
                    </span>
                    <p className="text-sm font-semibold tracking-tight text-foreground"><BrandText text={feature.label} /></p>
                  </div>
                  <h3 id={headingId} className="relative mt-6 text-balance text-xl font-medium leading-snug tracking-[-0.01em] text-foreground sm:text-[1.35rem]">
                    {feature.headline}
                  </h3>
                  <p className="relative mt-3 text-[0.95rem] leading-7 text-muted-foreground"><BrandText text={feature.body} /></p>
                  {feature.points ? (
                    <ul className="relative mt-4 space-y-2 text-sm leading-6 text-muted-foreground">
                      {feature.points.map((point) => (
                        <li key={point} className="flex gap-2">
                          <Check className="mt-1 size-4 shrink-0 text-[var(--primary-text)]" aria-hidden="true" />
                          <span><BrandText text={point} /></span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {feature.closing ? <p className="relative mt-4 text-sm font-medium leading-6 text-foreground"><BrandText text={feature.closing} /></p> : null}

                  {feature.email ? (
                    <div className="relative mt-6 rounded-2xl border border-border/80 bg-background/50 p-5">
                      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Mail className="size-4 text-[var(--primary-text)]" aria-hidden="true" />
                        {feature.email.title}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground"><BrandText text={feature.email.line} /></p>
                      <Link href={localizedPath(EMAIL_CONNECT_PATH, locale)} className={`mt-2 ${ctaLink}`}>
                        {feature.email.cta}
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : null}

                  <div className="relative mt-auto pt-6">
                    <Link href={localizedPath(featureRoutes[feature.id], locale)} className={ctaLink}>
                      {feature.cta}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
                )}
              </li>
            )
          })}
        </ul>

        <div className="mt-6 flex justify-center">
          <Link href={localizedPath(SERVICE_CENTER_PATH, locale)} className={ctaLink}>
            {copy.allServices}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <section aria-labelledby="home-platform-title" className="glass-card mt-16 grid gap-10 p-6 sm:p-10 lg:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-16 lg:p-14">
          <div className="flex flex-col">
            <h2 id="home-platform-title" className="text-balance font-display text-[clamp(1.75rem,3.2vw,2.6rem)] font-light leading-[1.1] tracking-[-0.03em] text-foreground">
              {copy.platformTitle}
            </h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8"><BrandText text={copy.platformBody} /></p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:mt-auto lg:pt-10">
              <Link href={localizedPath(CONTROL_TOWER_PATH, locale)} className="btn-brand justify-center">
                {copy.platformPrimary}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href={localizedPath(CASE_START_PATH, locale)} className="btn-glass justify-center">
                {copy.platformSecondary}
              </Link>
            </div>
          </div>

          {/* The order is the real flow: nothing reaches the e-mail step without the user's approval. */}
          <ol aria-label={copy.platformFlowLabel} className="relative grid content-center gap-1">
            <span className="absolute bottom-7 left-[1.625rem] top-7 w-px bg-border" aria-hidden="true" />
            {copy.platformNodes.map((node) => {
              const Icon = platformIcons[node.id]
              const approval = node.id === "approval"
              return (
                <li
                  key={node.id}
                  className={`relative flex items-center gap-4 rounded-2xl px-1.5 py-2 ${approval ? "bg-primary/5 ring-1 ring-primary/25" : ""}`}
                >
                  <span
                    className={`relative grid size-10 shrink-0 place-items-center rounded-full ${approval ? "bg-primary text-primary-foreground" : "bg-background text-[var(--primary-text)] ring-1 ring-border"}`}
                    aria-hidden="true"
                  >
                    <Icon className="size-[1.125rem]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">{node.label}</span>
                    <span className="block text-xs leading-5 text-muted-foreground">{node.line}</span>
                  </span>
                </li>
              )
            })}
          </ol>
        </section>

        <div className="mt-16" aria-label={copy.trustTitle} role="region">
          <ul className="trust-strip">
            {copy.trust.map((item) => {
              const Icon = trustIcons[item.id]
              const body = (
                <>
                  <Icon className="size-5 shrink-0 text-[var(--primary-text)]" aria-hidden="true" />
                  <span className="block">
                    <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">{item.line}</span>
                  </span>
                </>
              )
              return (
                <li key={item.id}>
                  {item.id === "gdpr" ? (
                    <Link href={localizedPath("/datenschutz", locale)} className="glass-card flex h-full items-start gap-3 rounded-2xl p-5">{body}</Link>
                  ) : (
                    <div className="glass-card flex h-full items-start gap-3 rounded-2xl p-5">{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
