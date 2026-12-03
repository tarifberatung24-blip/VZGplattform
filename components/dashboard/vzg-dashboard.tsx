"use client"

import { DashboardHero } from "@/components/dashboard/dashboard-hero"
import { FloatingHelperCta } from "@/components/dashboard/floating-helper"
import { AttentionList } from "@/components/one/attention-list"
import { PersonalDocumentCenter } from "@/components/one/personal-document-center"
import { PersonalCaseCenter } from "@/components/one/personal-case-center"
import { YourValueCard } from "@/components/dashboard/your-value-card"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import type { DashboardDocument } from "@/components/dashboard/document-analyzer"
import type { YourValue } from "@/lib/value/your-value"
import type { GrundversorgungMatch } from "@/lib/value/grundversorgung"

export type VzgDashboardProps = {
  firstName?: string | null
  profile?: { completeness: number | null } | null
  contracts: Array<{ id: string; title: string; category: string; provider_name: string | null; monthly_amount: number | null; status: string | null; end_date: string | null; review_status?: string | null; cancellation_deadline?: string | null }>
  documents: DashboardDocument[]
  reviewCount: number
  reminders: Array<{ id: string; title: string; due_at: string | null; status: string | null }>
  allCases?: Array<{ id: string; title: string; status: string; createdAt: string; institution?: string | null }>
  claimRequestId?: string | null
  yourValue?: YourValue | null
  grundversorgung?: GrundversorgungMatch[]
}

/**
 * HORIZON ONE — the personal service center.
 *
 * One home for the person: the one-click action bar on top, then what is
 * running (their cases), what they hold (their documents, each with its next
 * step), and what HORIZON watches for them (their evidenced value). Every
 * figure comes from data the page already loaded and confirmed — nothing is
 * estimated.
 */
export function VzgDashboard({ firstName, allCases, claimRequestId, documents, reminders, contracts, reviewCount, profile, yourValue, grundversorgung }: VzgDashboardProps) {
  const { locale, t } = useLanguage()
  return (
    <div className="mobile-client-dashboard horizon-dashboard relative min-h-[calc(100svh-4.5rem)] min-w-0 overflow-x-hidden bg-background px-4 pb-28 pt-5 text-foreground sm:px-6 sm:pt-6 md:min-h-[calc(100svh-3.5rem)] md:pb-8 lg:px-8">
      <div className="relative z-10 mx-auto min-w-0 max-w-[1100px]">
        <DashboardHero firstName={firstName} claimRequestId={claimRequestId ?? null} />
        <AttentionList
          reminders={reminders ?? []}
          contracts={contracts ?? []}
          reviewCount={reviewCount ?? 0}
          profileCompleteness={profile?.completeness}
          paths={{
            documents: localizedPath("/documents", locale),
            contracts: localizedPath("/vertraege", locale),
            profile: localizedPath("/profil", locale),
          }}
        />
        <PersonalCaseCenter cases={allCases ?? []} />
        <PersonalDocumentCenter documents={documents ?? []} />
        {yourValue ? <YourValueCard value={yourValue} grundversorgung={grundversorgung ?? []} /> : null}
        <p className="mt-8 mb-4 text-xs text-slate-300">{t.dashboard.footerNote}</p>
        <FloatingHelperCta />
      </div>
    </div>
  )
}
