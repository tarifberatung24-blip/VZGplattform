"use client"

import { useLanguage } from "@/lib/i18n/language-context"
import { premiumHomeCopy } from "@/lib/home/premium-copy"
import { LetterEnvelope } from "@/components/marketing/letter-envelope"

/**
 * Three steps beside the interactive letter: the envelope opens, the letter is
 * scanned and the explanation with the deadline appears (`letter-envelope.tsx`).
 */
export function HomeSteps() {
  const { locale } = useLanguage()
  const copy = premiumHomeCopy[locale]

  return (
    <section className="relative px-6 py-24 sm:px-10 lg:px-16" aria-labelledby="home-steps-title">
      <div className="mx-auto grid max-w-[1280px] items-center gap-14 lg:grid-cols-[0.8fr_1.2fr]">
        <header>
          <span className="eyebrow-brand">{copy.stepsEyebrow}</span>
          <h2 id="home-steps-title" className="mt-6 font-display text-[clamp(2.2rem,5vw,4rem)] font-light leading-[1.05] tracking-[-0.035em] text-foreground">
            {copy.stepsTitle}
          </h2>
          <ol className="mt-10 space-y-6">
            {copy.steps.map((step, index) => (
              <li key={step.title} className="flex items-start gap-5">
                <span className="font-display text-4xl font-light tabular-nums text-[var(--primary-text)]">{index + 1}</span>
                <div>
                  <h3 className="font-display text-2xl font-light tracking-tight text-foreground">{step.title}</h3>
                  <p className="mt-1 text-base leading-7 text-muted-foreground">{step.line}</p>
                </div>
              </li>
            ))}
          </ol>
        </header>
        <LetterEnvelope locale={locale} />
      </div>
    </section>
  )
}
