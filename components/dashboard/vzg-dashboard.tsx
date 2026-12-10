"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, FileText, ListChecks, MessagesSquare, Plus, Settings2, Upload } from "lucide-react"

import { PersonalCaseCenter } from "@/components/one/personal-case-center"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { DeskActionCard, DeskCard, DeskPageHeader, DeskSectionHeader, deskPage, deskRail } from "@/components/ui/desk"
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
 * The consumer home screen.
 *
 * One greeting, four entry points and the owner's open cases. Everything that
 * is not needed to start or continue a task lives behind "Mehr". The extra
 * props are kept because the server page already loads them for the secondary
 * "Mehr" page and for the claim handoff; this screen does not render them.
 */
export function VzgDashboard({ firstName, allCases, claimRequestId, reviewCount, documents }: VzgDashboardProps) {
  const { locale, t } = useLanguage()
  const name = typeof firstName === "string" && firstName.trim() ? firstName.trim() : null
  const [claimStatus, setClaimStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!claimRequestId) return
    let active = true
    void fetch("/api/service-requests/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: claimRequestId }),
    }).then((response) => {
      if (!active) return
      setClaimStatus(response.ok
        ? (locale === "de" ? "Fall verbunden." : "Случаят е свързан.")
        : (locale === "de" ? "Verbinden fehlgeschlagen." : "Свързването е неуспешно."))
      if (response.ok) window.history.replaceState({}, "", window.location.pathname)
    }).catch(() => {
      if (active) setClaimStatus(locale === "de" ? "Verbinden fehlgeschlagen." : "Свързването е неуспешно.")
    })
    return () => { active = false }
  }, [claimRequestId, locale])

  const reviewHint = reviewCount > 0
    ? t.dashboard.reviewDue.replace("{count}", String(reviewCount))
    : undefined

  return (
    <div className={deskPage}>
      <div className={cn(deskRail, "space-y-4")}>
        <DeskPageHeader
          title={name ? `${t.dashboard.greeting}, ${name}` : t.dashboard.greeting}
          description={t.dashboard.question}
        />

        {claimStatus ? (
          <p role="status" className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600">
            {claimStatus}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DeskActionCard href={localizedPath("/guide", locale)} icon={Plus} label={t.dashboard.actions.newCase} />
          <DeskActionCard href="#faelle" icon={ListChecks} label={t.dashboard.actions.myCases} />
          <DeskActionCard href={localizedPath("/documents", locale)} icon={Upload} label={t.dashboard.actions.documents} hint={reviewHint} />
          <DeskActionCard href={localizedPath("/forum", locale)} icon={MessagesSquare} label={t.dashboard.actions.help} />
        </div>

        <div id="faelle" className="scroll-mt-24">
          <PersonalCaseCenter cases={allCases ?? []} limit={5} />
        </div>

        {documents.length > 0 ? (
          <DeskCard>
            <DeskSectionHeader title={t.dashboard.letters} count={documents.length} />
            <ul className="divide-y divide-slate-100">
              {documents.slice(0, 3).map((document) => (
                <li key={document.id}>
                  <Link
                    href={`${localizedPath("/dashboard", locale)}?view=brief&doc=${document.id}`}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                  >
                    <FileText className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">{document.original_filename}</span>
                    <span className="shrink-0 text-xs font-semibold text-slate-700">{t.letterExplainer.open}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </DeskCard>
        ) : null}

        <DeskCard className="p-0">
          <Link
            href={`${localizedPath("/dashboard", locale)}?view=mehr`}
            className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/30"
          >
            <span className="flex items-center gap-2">
              <Settings2 className="size-4 text-slate-500" aria-hidden="true" />
              {t.dashboard.more}
            </span>
            <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
          </Link>
        </DeskCard>
      </div>
    </div>
  )
}
