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
 * Premium redesign: the hero is a full-screen night view of Berlin with a dark
 * gradient toward the text, so the headline reads at AA contrast on any crop.
 * The photo is the LCP element, so it loads eagerly at high priority as AVIF or
 * WebP. The section is always midnight (`dark`), whatever theme the visitor
 * picked, because the photo is.
 *
 * The letter demo (`LetterEnvelope`) moved below the six doors (see
 * `home-showcase.tsx`); the orbit map (`layer0-orbit.tsx`) stays unused until its
 * redesign is approved by the owner.
 */
export function AnimatedHero() {
  const { t, locale } = useLanguage()

  return (
    <div className="layer0-hero premium-hero dark flex flex-col">
      <BrandPicture
        name="hero-berlin-night"
        alt=""
        sizes="100vw"
        priority
        className="premium-hero__media"
      />
      <main className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-end px-6 pt-32 pb-20 lg:justify-center lg:pb-24 sm:px-10 lg:px-16">
        <div className="flex max-w-2xl flex-col items-start gap-9">
          <h1 className="font-display text-balance text-white">
            <HorizonWordmark className="block text-[clamp(4rem,9vw,7.25rem)] text-white drop-shadow-[0_0_34px_rgb(99_102_241_/_0.55)]" />
            <span className="text-brand-gradient mt-5 block text-[clamp(1.9rem,4.4vw,3.6rem)] font-light leading-[1.08] tracking-[-0.03em]">
              {t.home.hero.headline2}
            </span>
          </h1>

          <div className="flex flex-wrap items-center gap-4">
            <Link href={localizedPath("/auth/login", locale)} className="btn-brand">
              {t.home.hero.loginCta}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href={localizedPath("/learning-center", locale)} className="btn-glass">
              <BrandText text={t.home.hero.howCta} />
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
