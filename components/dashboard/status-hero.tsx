"use client"

import { ArrowDown } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { partitionCases, type CaseLike } from "@/lib/one/personal-center"
import { statusHeroCopy } from "@/lib/dashboard/status-hero-copy"

/**
 * The greeting and the big status card, after the banking-app reference.
 *
 * Every figure is a count of rows the dashboard page already loaded: cases split
 * by who acts next, open deadlines and documents. Nothing is estimated.
 */
export function StatusHero({
  firstName,
  cases,
  deadlines,
  documents,
}: {
  firstName?: string | null
  cases: CaseLike[]
  deadlines: number
  documents: number
}) {
  const { locale } = useLanguage()
  const copy = statusHeroCopy[locale]
  const { waitingForUser, inProgress } = partitionCases(cases)
  const name = typeof firstName === "string" && firstName.trim() ? firstName.trim() : null

  const figures = [
    { label: copy.inProgress, value: inProgress.length },
    { label: copy.deadlines, value: deadlines },
    { label: copy.documents, value: documents },
  ]

  return (
    <section className="mb-6" aria-labelledby="status-hero-title">
      <h1 id="status-hero-title" className="font-display text-[clamp(1.6rem,3.5vw,2.4rem)] font-light tracking-[-0.03em] text-foreground">
        {copy.hello(name)}
      </h1>
      <div className="status-hero-card mt-4">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c3ceff]">{copy.cardLabel}</span>
            <span className="mt-2 flex items-baseline gap-3">
              <span className="text-5xl font-semibold tabular-nums tracking-tight text-white sm:text-6xl">{waitingForUser.length}</span>
              <span className="text-sm text-[#d6dcff]">{copy.waiting}</span>
            </span>
          </div>
          <a
            href="#one-cases-title"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-semibold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.2)] transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {copy.openCases}
            <ArrowDown className="size-4" aria-hidden="true" />
          </a>
        </div>
        <dl className="relative z-10 mt-6 grid grid-cols-3 gap-3">
          {figures.map((figure) => (
            <div key={figure.label} className="rounded-2xl bg-white/[0.07] px-4 py-3 shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.1)]">
              <dt className="truncate text-[10px] font-medium uppercase tracking-[0.08em] text-[#c3ceff] sm:text-[11px] sm:tracking-[0.12em]">{figure.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">{figure.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
