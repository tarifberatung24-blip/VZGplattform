"use client"

import { HorizonHome } from "@/components/horizon/horizon-home"
import { AttentionList } from "@/components/one/attention-list"
import { PersonalDocumentCenter } from "@/components/one/personal-document-center"
import { PersonalCaseCenter } from "@/components/one/personal-case-center"
import { YourValueCard } from "@/components/dashboard/your-value-card"
import { StatusHero } from "@/components/dashboard/status-hero"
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
  caseCounts?: Record<string, number>
  allCases?: Array<{ id: string; title: string; status: string; createdAt: string }>
  moduleError?: string | null
  claimRequestId?: string | null
  yourValue?: YourValue | null
  grundversorgung?: GrundversorgungMatch[]
}

/**
 * HORIZON ONE — the personal service center.
 *
 * One home for the person: what is running (their cases), what they hold (their
 * documents, each with its next step), and what HORIZON watches for them (their
 * evidenced value). The module grid stays as the only "start something" surface;
 * everything below it answers "what is already running for me". Every figure
 * comes from data the page already loaded and confirmed — nothing is estimated.
 */
export function VzgDashboard({ firstName, caseCounts, allCases, moduleError, claimRequestId, documents, reminders, contracts, reviewCount, profile, yourValue, grundversorgung }: VzgDashboardProps) {
  const { locale } = useLanguage()
  return (
    <div className="mobile-client-dashboard horizon-dashboard relative min-h-[calc(100svh-4.5rem)] min-w-0 overflow-x-hidden bg-background px-4 pb-28 pt-5 text-foreground sm:px-6 sm:pt-6 md:min-h-[calc(100svh-3.5rem)] md:pb-8 lg:px-8">
      <div className="relative z-10 mx-auto min-w-0 max-w-[1100px]">
        <StatusHero firstName={firstName} cases={allCases ?? []} deadlines={(reminders ?? []).length} documents={(documents ?? []).length} />
        <HorizonHome errorCode={moduleError ?? null} caseCounts={caseCounts ?? {}} claimRequestId={claimRequestId ?? null} />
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
      </div>
    </div>
  )
}
