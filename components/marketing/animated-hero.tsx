"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { BrandText, HorizonWordmark } from "@/components/brand/horizon-wordmark"
import { BrandPicture } from "@/components/brand/brand-picture"

/**
 * Layer 0 home hero: headline and two buttons, nothing else.
 *
 * Premium redesign: the hero is a night view of Berlin from an office (mirrored
 * master), with the man at the window on the right kept in frame at every
 * breakpoint. The large display wordmark, the headline and the buttons sit on
 * the left over the sky, darkened only on that side. On phones the text stacks
 * over the lower part of the photo on a bottom gradient.
 * The photo is the LCP element, so it loads eagerly at high priority as AVIF or
 * WebP. The dark theme shows the night photo, the light theme a daylight view of
 * the same city (mirrored the same way, man on the right); only the visible one
 * is downloaded, because the hidden <picture> has `display: none`.
 *
 * The letter demo (`LetterEnvelope`) moved below the five service doors (see
 * `home-showcase.tsx`); the orbit map (`layer0-orbit.tsx`) stays unused until its
 * redesign is approved by the owner.
 */
export function AnimatedHero() {
  const { t, locale } = useLanguage()

  return (
    <div className="layer0-hero premium-hero flex flex-col">
      <BrandPicture
        name="hero-berlin-night"
        alt=""
        sizes="(max-aspect-ratio: 16/9) 178vh, 100vw"
        priority
        className="premium-hero__media premium-hero__media--night"
      />
      <BrandPicture
        name="hero-berlin-day"
        alt=""
        sizes="(max-aspect-ratio: 16/9) 178vh, 100vw"
        className="premium-hero__media premium-hero__media--day"
      />
      <main className="relative z-10 flex w-full flex-1 flex-col justify-end px-6 pt-28 pb-8 sm:px-10 sm:pb-16 lg:justify-center lg:px-16 lg:pb-20">
        <div className="flex w-full max-w-[34rem] flex-col items-start gap-5 sm:gap-7 lg:w-[min(36rem,42vw)] lg:max-w-none lg:gap-9">
          <h1 className="font-display text-balance text-white">
            <HorizonWordmark variant="display" className="hero-brandword block" />
            <span className="text-brand-gradient mt-4 block text-[clamp(1.75rem,3.6vw,3.2rem)] font-light leading-[1.1] tracking-[-0.03em] lg:mt-6">
              {t.home.hero.headline2}
            </span>
          </h1>

          <div className="flex flex-wrap items-center gap-4">
            <Link href={localizedPath("/auth/login", locale)} className="btn-brand">
              {t.home.hero.loginCta}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href={localizedPath("/service-center", locale)} className="btn-glass">
              <BrandText text={t.home.hero.howCta} />
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
