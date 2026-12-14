"use client"

import Link from "next/link"
import type { PointerEvent } from "react"
import {
  ArrowRight,
  BookOpen,
  Building2,
  FileText,
  Globe2,
  LockKeyhole,
  ReceiptText,
  Scale,
  ShieldCheck,
  WalletCards,
  Briefcase,
  type LucideIcon,
} from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { BrandPicture, type BrandImage } from "@/components/brand/brand-picture"
import { serviceCenterEntries, SERVICE_CENTER_PATH } from "@/lib/service-center/catalog"
import { premiumHomeCopy } from "@/lib/home/premium-copy"
import { NetworkGlobe } from "@/components/marketing/network-globe"

const doorIcons: Record<string, LucideIcon> = {
  letter: FileText,
  institution: Building2,
  tax: ReceiptText,
  contract: WalletCards,
  company: Briefcase,
  learn: BookOpen,
}

/** Two doors carry a photo: the document for the authority door, the dashboard for taxes. */
const doorImages: Partial<Record<string, { name: BrandImage; alt: "documentsImageAlt" | "financeImageAlt" }>> = {
  institution: { name: "documents-desk", alt: "documentsImageAlt" },
  tax: { name: "finance-dashboard", alt: "financeImageAlt" },
}

/** Doors to the left of the globe, in catalog order; the rest sit to the right. */
const leftIds = new Set(["letter", "institution", "contract"])

/** Cursor spotlight: the card reads --mx/--my (see `.spot-card` in globals.css). */
function trackPointer(event: PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`)
}

const trustIcons = { gdpr: ShieldCheck, hosting: Globe2, encryption: LockKeyhole, preparation: Scale } as const

/**
 * The five service doors of HORIZON around the glowing globe, then the trust strip.
 *
 * The doors are the service catalog's canonical entries (names, summaries and
 * routes unchanged), so this section can only show what the service center shows.
 * The globe is an interactive canvas (`network-globe.tsx`) over a static photo fallback.
 */
export function HomeDoors() {
  const { locale } = useLanguage()
  const copy = premiumHomeCopy[locale]
  const leftDoors = serviceCenterEntries.filter((entry) => leftIds.has(entry.id))
  const rightDoors = serviceCenterEntries.filter((entry) => !leftIds.has(entry.id))

  return (
    <section className="home-flow relative overflow-hidden px-6 py-24 text-foreground sm:px-10 lg:px-16 lg:py-32" aria-labelledby="home-doors-title">
      <div className="relative mx-auto max-w-[1280px]">
        <header className="mx-auto max-w-3xl text-center">
          <span className="eyebrow-brand"><BrandText text={copy.doorsEyebrow} /></span>
          <h2 id="home-doors-title" className="mt-6 font-display text-[clamp(2.2rem,5vw,4rem)] font-light leading-[1.05] tracking-[-0.035em] text-foreground">
            {copy.doorsTitle}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted-foreground"><BrandText text={copy.doorsIntro} /></p>
        </header>

        <div className="relative mt-16 grid items-center gap-5 lg:grid-cols-[1fr_minmax(22rem,1.45fr)_1fr] lg:gap-6">
          {/* The globe is the centre of the service doors; the glass tiles sit around it. */}
          <div className="relative order-first lg:order-none lg:col-start-2 lg:row-start-1">
            <NetworkGlobe />
          </div>

          {[leftDoors, rightDoors].map((doors, column) => (
            <ul key={column} className={`relative grid gap-5 sm:grid-cols-2 lg:grid-cols-1 lg:row-start-1 ${column === 0 ? "lg:col-start-1" : "lg:col-start-3"}`}>
              {doors.map((entry) => {
                const Icon = doorIcons[entry.id] ?? FileText
                const image = doorImages[entry.id]
                return (
                  <li key={entry.id} className="min-w-0">
                    <Link
                      href={localizedPath(entry.href ?? SERVICE_CENTER_PATH, locale)}
                      onPointerMove={trackPointer}
                      className="glass-card spot-card group relative flex h-full min-h-[11.5rem] flex-col overflow-hidden"
                    >
                      {image ? (
                        <>
                          <BrandPicture
                            name={image.name}
                            alt={copy[image.alt]}
                            sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                            className="absolute inset-0"
                            imgClassName="h-full w-full object-cover opacity-25 dark:opacity-45 transition duration-700 group-hover:scale-105 group-hover:opacity-40 dark:group-hover:opacity-60 motion-reduce:transition-none"
                          />
                          <span className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/30" aria-hidden="true" />
                        </>
                      ) : null}
                      <span className="relative flex flex-1 items-start gap-4 p-5">
                        <span className="quick-action-orb size-11 shrink-0" aria-hidden="true">
                          <Icon className="size-5" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col self-stretch">
                          <span className="block text-lg font-medium tracking-tight text-foreground">{entry.name[locale]}</span>
                          <span className="mt-1.5 block text-sm leading-6 text-muted-foreground"><BrandText text={entry.summary[locale]} /></span>
                          <span className="mt-auto inline-flex items-center gap-2 pt-3 text-sm font-semibold text-[var(--primary-text)]">
                            {copy.doorOpen}
                            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Link href={localizedPath(SERVICE_CENTER_PATH, locale)} className="btn-glass">
            {copy.allServices}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-20" aria-label={copy.trustTitle} role="region">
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
