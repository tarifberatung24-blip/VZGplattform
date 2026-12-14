"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { premiumHomeCopy } from "@/lib/home/premium-copy"

/**
 * Closing call to action: one card whose border is traced by a slow light beam
 * (inspired by the "border beam card" pattern). No price is shown on purpose:
 * the public pricing page shows none either.
 */
export function HomeCta() {
  const { locale } = useLanguage()
  const copy = premiumHomeCopy[locale]

  return (
    <section className="relative px-6 pb-28 sm:px-10 lg:px-16" aria-labelledby="home-cta-title">
      <div className="beam-card mx-auto max-w-3xl">
        <div className="relative flex flex-col items-center gap-6 rounded-[23px] bg-background px-6 py-14 text-center sm:px-12">
          <h2 id="home-cta-title" className="font-display text-[clamp(2rem,4.5vw,3.4rem)] font-light leading-[1.08] tracking-[-0.03em] text-foreground">
            {copy.ctaTitle}
          </h2>
          <p className="text-lg leading-8 text-muted-foreground">{copy.ctaLine}</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href={localizedPath("/auth/sign-up", locale)} className="btn-brand">
              {copy.ctaPrimary}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href={localizedPath("/pricing", locale)} className="btn-glass">
              {copy.ctaSecondary}
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
