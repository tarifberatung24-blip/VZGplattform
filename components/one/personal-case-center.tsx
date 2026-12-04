"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Hourglass } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { caseStatusLabel, caseTitleLabel } from "@/lib/horizon/guide/copy"
import { partitionCases, type CaseLike } from "@/lib/one/personal-center"

type CaseTab = "processing" | "drafts" | "done"

const tabs: readonly { key: CaseTab; labelKey: "processing" | "drafts" | "done" }[] = [
  { key: "processing", labelKey: "processing" },
  { key: "drafts", labelKey: "drafts" },
  { key: "done", labelKey: "done" },
]

/**
 * HORIZON ONE — the personal case center ("Моите заявки").
 *
 * One clean section: a single header, three tabs (in work / drafts / done) and
 * rows that show the real case identifier — the company or document name, or
 * the short case id plus creation date when neither is available. Rows link to
 * the existing guide workspace; nothing here opens or advances a case by
 * itself.
 */
export function PersonalCaseCenter({ cases }: { cases: CaseLike[] }) {
  const { locale, t } = useLanguage()
  const [tab, setTab] = useState<CaseTab>("processing")

  const byTab: Record<CaseTab, CaseLike[]> = { processing: [], drafts: [], done: [] }
  for (const item of cases) {
    if (item.status === "draft") byTab.drafts.push(item)
    else if (item.status === "completed") byTab.done.push(item)
    else byTab.processing.push(item)
  }

  const activeKey = tab
  const items = byTab[activeKey]
  const { waitingForUser, inProgress } = partitionCases(items)
  const ordered =
    activeKey === "processing" ? [...waitingForUser, ...inProgress] : items

  const renderRow = (item: CaseLike) => {
    const shortId = item.id.slice(0, 7)
    const title = caseTitleLabel(locale, item.title)
    const byline = item.institution ?? `#${shortId}`
    const date = new Date(item.createdAt).toLocaleDateString(locale, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
    return (
      <Link
        key={item.id}
        href={localizedPath(`/guide/${item.id}`, locale)}
        className="paper paper-link flex items-center justify-between gap-4 p-3"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <Hourglass className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
          <span className="mt-0.5 block text-xs text-slate-300">
            {byline} · {date}
          </span>
        </span>
        <span className="text-xs font-semibold text-slate-300">
          {caseStatusLabel(locale, item.status)}
        </span>
        <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
      </Link>
    )
  }

  return (
    <section className="paper mt-6 p-5" aria-labelledby="my-cases-title">
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 id="my-cases-title" className="text-xl font-semibold tracking-tight text-foreground">
            {t.dashboard.cases.heading}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            {t.dashboard.cases.tabs[activeKey]} ({items.length})
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {tabs.map((tabItem) => {
            const active = activeKey === tabItem.key
            return (
              <button
                key={tabItem.key}
                type="button"
                onClick={() => setTab(tabItem.key)}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-secondary",
                  active
                    ? "bg-primary text-primary-foreground border-transparent"
                    : "border-border text-slate-300 hover:text-foreground",
                )}
              >
                {t.dashboard.cases.tabs[tabItem.labelKey]}
              </button>
            )
          })}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-300">{t.dashboard.cases.empty}</p>
      ) : (
        <div className="mt-4 space-y-3">{ordered.map((item) => renderRow(item))}</div>
      )}
    </section>
  )
}
