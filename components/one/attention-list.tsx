"use client"

import Link from "next/link"
import { AlertTriangle, ArrowRight, CalendarClock, Info } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { buildAttentionItems, type AttentionItem, type AttentionTone } from "@/lib/dashboard/attention"
import { getOneCenterCopy } from "@/lib/one/copy"
import { DeskCard, DeskEmpty, DeskSectionHeader } from "@/components/ui/desk"

const toneIcon: Record<AttentionTone, typeof Info> = { urgent: AlertTriangle, soon: CalendarClock, info: Info }

/**
 * "What needs you now", rendered from the tested `buildAttentionItems` model.
 * The ordering and the wording stay in the model; this component only draws it
 * on the same card surface as the rest of the dashboard.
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

  return (
    <DeskCard>
      <DeskSectionHeader title={copy.attention.heading} count={items.length} />
      {items.length === 0 ? (
        <DeskEmpty>{copy.attention.intro}</DeskEmpty>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item: AttentionItem) => {
            const Icon = toneIcon[item.tone]
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/30"
                >
                  <Icon className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{item.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{item.detail}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </DeskCard>
  )
}
