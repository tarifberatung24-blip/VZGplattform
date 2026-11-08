"use client"

import Link from "next/link"
import { ArrowRight, Clock, Hourglass } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { caseStatusLabel } from "@/lib/horizon/guide/copy"
import { getOneCenterCopy } from "@/lib/one/copy"
import { partitionCases, type CaseLike } from "@/lib/one/personal-center"

/**
 * HORIZON ONE — the personal case center.
 *
 * One place for "what is running for me". Cases are split by who acts next: the
 * ones that wait for the owner first, then the ones the team is handling. The
 * status word comes from the shared case vocabulary, so it matches the case
 * workspace. Each row links to the existing guide workspace; nothing here opens
 * or advances a case by itself.
 */
export function PersonalCaseCenter({ cases }: { cases: CaseLike[] }) {
  const { locale } = useLanguage()
  const copy = getOneCenterCopy(locale)
  const { waitingForUser, inProgress } = partitionCases(cases)

  const renderRow = (item: CaseLike, waiting: boolean) => (
    <Link
      key={item.id}
      href={localizedPath(`/guide/${item.id}`, locale)}
      className="paper paper-link flex items-center justify-between gap-4 p-3"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          {waiting ? <Clock className="size-4" aria-hidden="true" /> : <Hourglass className="size-4" aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{item.title}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">{caseStatusLabel(locale, item.status)}</span>
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
    </Link>
  )

  return (
    <section className="paper mt-6 p-5" aria-labelledby="one-cases-title">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{copy.cases.heading}</p>
          <h2 id="one-cases-title" className="mt-1 text-xl font-semibold tracking-tight">{copy.cases.heading}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{copy.cases.intro}</p>
        </div>
        {cases.length > 0 ? <span className="shrink-0 text-xs text-muted-foreground">{copy.cases.count(cases.length)}</span> : null}
      </div>

      {cases.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">{copy.cases.empty}</p>
      ) : (
        <div className="mt-4 space-y-4">
          {waitingForUser.length > 0 ? (
            <div>
              <h3 className="text-sm font-semibold text-foreground">{copy.cases.waitingHeading}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{copy.cases.waitingNote}</p>
              <div className="mt-2 space-y-2">{waitingForUser.map((item) => renderRow(item, true))}</div>
            </div>
          ) : null}
          {inProgress.length > 0 ? (
            <div>
              <h3 className="text-sm font-semibold text-foreground">{copy.cases.progressHeading}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{copy.cases.progressNote}</p>
              <div className="mt-2 space-y-2">{inProgress.map((item) => renderRow(item, false))}</div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
