"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { BrandPicture } from "@/components/brand/brand-picture"
import { LetterEnvelope } from "@/components/marketing/letter-envelope"
import { premiumHomeCopy } from "@/lib/home/premium-copy"

/**
 * Below the doors: the interactive letter demo that used to sit beside the
 * headline, then the app teaser with the phone photo. Both stay midnight.
 */
export function HomeShowcase() {
  const { locale } = useLanguage()
  const copy = premiumHomeCopy[locale]

  return (
    <div className="dark bg-[var(--midnight-0)] text-foreground">
      <section className="relative px-6 py-24 sm:px-10 lg:px-16" aria-labelledby="home-showcase-title">
        <div className="mx-auto grid max-w-[1280px] items-center gap-14 lg:grid-cols-[0.8fr_1.2fr]">
          <header>
            <span className="eyebrow-brand">{copy.showcaseEyebrow}</span>
            <h2 id="home-showcase-title" className="mt-6 font-display text-[clamp(2rem,4vw,3.2rem)] font-light leading-[1.08] tracking-[-0.03em] text-white">
              {copy.showcaseTitle}
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted-foreground"><BrandText text={copy.showcaseIntro} /></p>
          </header>
          <LetterEnvelope locale={locale} />
        </div>
      </section>

      <section className="relative overflow-hidden px-6 pb-28 sm:px-10 lg:px-16" aria-labelledby="home-app-title">
        <div className="glass-card mx-auto grid max-w-[1280px] items-center gap-10 overflow-hidden p-8 sm:p-12 lg:grid-cols-2">
          <div>
            <span className="eyebrow-brand">{copy.appEyebrow}</span>
            <h2 id="home-app-title" className="mt-6 font-display text-[clamp(2rem,4vw,3.2rem)] font-light leading-[1.08] tracking-[-0.03em] text-white">
              {copy.appTitle}
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted-foreground">{copy.appIntro}</p>
            <Link href={localizedPath("/app", locale)} className="btn-brand mt-8">
              {copy.appCta}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <BrandPicture
            name="mobile-app"
            alt={copy.appImageAlt}
            sizes="(min-width: 1024px) 620px, 100vw"
            className="block overflow-hidden rounded-[20px]"
            imgClassName="h-auto w-full"
          />
        </div>
      </section>
    </div>
  )
}
