"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { AttentionList } from "@/components/one/attention-list"
import { YourValueCard } from "@/components/dashboard/your-value-card"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { navGroups } from "@/lib/navigation/horizon-nav"
import { DeskCard, DeskPageHeader, deskPage, deskRail } from "@/components/ui/desk"
import type { YourValue } from "@/lib/value/your-value"
import type { GrundversorgungMatch } from "@/lib/value/grundversorgung"

/**
 * The "Mehr" page. Everything that is not needed to start or continue a case
 * lives here: the short attention list, the existing workspace destinations,
 * the value summary and the product disclaimer.
 */
export function DashboardMore({
  reminders,
  contracts,
  reviewCount,
  profileCompleteness,
  yourValue,
  grundversorgung,
}: {
  reminders: Array<{ id: string; title: string; due_at: string | null; status: string | null }>
  contracts: Array<{ id: string; title: string; monthly_amount: number | null; cancellation_deadline?: string | null; status?: string | null }>
  reviewCount: number
  profileCompleteness: number | null | undefined
  yourValue?: YourValue | null
  grundversorgung?: GrundversorgungMatch[]
}) {
  const { locale, t } = useLanguage()

  return (
    <div className={deskPage}>
      <div className={cn(deskRail, "space-y-4")}>
        <DeskPageHeader title={t.dashboardMore.title} description={t.dashboardMore.description} />

        <AttentionList
          reminders={reminders ?? []}
          contracts={contracts ?? []}
          reviewCount={reviewCount ?? 0}
          profileCompleteness={profileCompleteness}
          paths={{
            documents: localizedPath("/documents", locale),
            contracts: localizedPath("/vertraege", locale),
            profile: localizedPath("/profil", locale),
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          {navGroups.map((group) => (
            <DeskCard key={group.id}>
              <p className="border-b border-slate-100 px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
                {t.navGroups[group.labelKey]}
              </p>
              <ul className="divide-y divide-slate-100">
                {group.items.filter((item) => item.id !== "dashboard").map((item) => (
                  <li key={item.id}>
                    <Link
                      href={localizedPath(item.href, locale)}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/30"
                    >
                      {t.navItems[item.labelKey]}
                      <ChevronRight className="size-4 text-slate-400" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </DeskCard>
          ))}
        </div>

        {yourValue ? <YourValueCard value={yourValue} grundversorgung={grundversorgung ?? []} /> : null}

        <p className="px-1 text-xs text-slate-400">{t.dashboardMore.disclaimer}</p>
      </div>
    </div>
  )
}
