"use client"

import Link from "next/link"
import { AlertTriangle, ArrowRight, CalendarClock, Info } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { buildAttentionItems, type AttentionItem, type AttentionTone } from "@/lib/dashboard/attention"
import { getOneCenterCopy } from "@/lib/one/copy"

/**
 * HORIZON ONE — "what needs you now".
 *
 * Renders the already-built and tested `buildAttentionItems` model: overdue and
 * near deadlines, upcoming cancellation dates, documents waiting for review,
 * contracts without a monthly amount and an incomplete profile. It computes
 * nothing itself, so the ordering and the wording stay in the tested model.
 */
export function AttentionList({
  reminders,
  contracts,
  reviewCount,
  profileCompleteness,
  paths,
}: {
  reminders: Array<{ id: string; title: string; due_at: string | null; status: string | null }>
  contracts: Array<{ id: string; title: string; monthly_amount: number | null; cancellation_deadline?: string | null; status?: string | null }>
  reviewCount: number
  profileCompleteness: number | null | undefined
  paths: { documents: string; contracts: string; profile: string }
}) {
  const { locale } = useLanguage()
  const copy = getOneCenterCopy(locale)
  const items = buildAttentionItems({ locale, now: new Date(), reminders, contracts, reviewCount, profileCompleteness, paths })

  if (items.length === 0) return null

  const toneClass: Record<AttentionTone, string> = {
    urgent: "paper-note paper-note-danger",
    soon: "paper-note",
    info: "paper-inset",
  }
  const toneIcon: Record<AttentionTone, typeof Info> = { urgent: AlertTriangle, soon: CalendarClock, info: Info }

  return (
    <section className="mt-6" aria-labelledby="one-attention-title">
      <h2 id="one-attention-title" className="text-lg font-semibold tracking-tight">
        {copy.attention.heading}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{copy.attention.intro}</p>
      <div className="mt-3 space-y-2">
        {items.map((item: AttentionItem) => {
          const Icon = toneIcon[item.tone]
          return (
            <Link key={item.id} href={item.href} className={`paper ${toneClass[item.tone]} flex items-center justify-between gap-4 p-3`}>
              <span className="flex min-w-0 items-center gap-3">
                <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{item.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{item.detail}</span>
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          )
        })}
      </div>
    </section>
  )
}
