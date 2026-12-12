"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  FileText,
  ListChecks,
  MessagesSquare,
  Plus,
  Settings2,
  Upload,
  UserRound,
  WalletCards,
} from "lucide-react"

import { PersonalCaseCenter } from "@/components/one/personal-case-center"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { formatMoney } from "@/lib/dashboard/contracts-data"
import {
  AccentCard,
  Badge,
  DeskActionCard,
  DeskSectionHeader,
  GlassCard,
  PillButton,
  StatCard,
  glassSurface,
} from "@/components/ui/desk"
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
 * The consumer home screen in the light theme.
 *
 * Greeting, four figures that come straight from the rows the page already
 * loaded, one maroon next step and the owner's open cases. Everything that is
 * not needed to start or continue a task lives behind "Mehr". No number here is
 * invented: a missing value renders as 0 (or the list's own empty state), which
 * is why the stat row takes no deltas.
 */
export function VzgDashboard({ firstName, profile, contracts, allCases, claimRequestId, reviewCount, documents }: VzgDashboardProps) {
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

  const openCases = (allCases ?? []).filter(
    (item) => item.status !== "completed" && item.status !== "cancelled",
  )
  const completeness = typeof profile?.completeness === "number" ? Math.round(profile.completeness) : 0
  // A cancelled contract is no longer paid, so it must not inflate the figure.
  const monthlyTotal = contracts
    .filter((contract) => contract.status !== "cancelled")
    .reduce((sum, contract) => sum + (contract.monthly_amount ?? 0), 0)

  // One next step, chosen from the data: unfinished paperwork first, then the
  // first upload, then the everyday case work.
  const nextAction =
    reviewCount > 0
      ? {
          title: t.dashboard.nextAction.reviewTitle,
          body: t.dashboard.nextAction.reviewBody.replace("{count}", String(reviewCount)),
          cta: t.dashboard.nextAction.reviewCta,
          href: localizedPath("/documents", locale),
        }
      : documents.length === 0
        ? {
            title: t.dashboard.nextAction.uploadTitle,
            body: t.dashboard.nextAction.uploadBody,
            cta: t.dashboard.nextAction.uploadCta,
            href: localizedPath("/documents", locale),
          }
        : {
            title: t.dashboard.nextAction.caseTitle,
            body: t.dashboard.nextAction.caseBody,
            cta: t.dashboard.nextAction.caseCta,
            href: localizedPath("/guide", locale),
          }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6">
      <div className="space-y-4">
        <header className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--text)] sm:text-3xl">
            {name ? `${t.dashboard.greeting}, ${name}` : t.dashboard.greeting}
          </h1>
          <p className="mt-1 text-sm text-[color:var(--text-muted)]">{t.dashboard.question}</p>
        </header>

        {claimStatus ? (
          <p
            role="status"
            className={cn(glassSurface, "rounded-[var(--radius)] px-4 py-3 text-sm text-[color:var(--text)]")}
          >
            {claimStatus}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={ListChecks} label={t.dashboard.stats.openCases} value={openCases.length} />
          <StatCard icon={FileText} label={t.dashboard.stats.toReview} value={reviewCount} />
          <StatCard icon={UserRound} label={t.dashboard.stats.profile} value={`${completeness}%`} />
          <StatCard
            icon={WalletCards}
            label={t.dashboard.stats.monthlyCosts}
            value={formatMoney(monthlyTotal, locale)}
          />
        </div>

        <AccentCard className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold tracking-[0.16em] text-white/70 uppercase">
                {t.dashboard.nextAction.eyebrow}
              </p>
              {reviewCount > 0 ? (
                <Badge className="border-0 bg-white/20 text-white">
                  {t.dashboard.reviewDue.replace("{count}", String(reviewCount))}
                </Badge>
              ) : null}
            </div>
            <h2 className="mt-1 text-lg font-semibold sm:text-xl">{nextAction.title}</h2>
            <p className="mt-1 text-sm text-white/80">{nextAction.body}</p>
          </div>
          <PillButton variant="light" href={nextAction.href} icon={ArrowRight} className="shrink-0">
            {nextAction.cta}
          </PillButton>
        </AccentCard>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DeskActionCard surface="glass" href={localizedPath("/guide", locale)} icon={Plus} label={t.dashboard.actions.newCase} />
          <DeskActionCard surface="glass" href="#faelle" icon={ListChecks} label={t.dashboard.actions.myCases} />
          <DeskActionCard surface="glass" href={localizedPath("/documents", locale)} icon={Upload} label={t.dashboard.actions.documents} />
          <DeskActionCard surface="glass" href={localizedPath("/forum", locale)} icon={MessagesSquare} label={t.dashboard.actions.help} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div id="faelle" className="scroll-mt-24">
            <PersonalCaseCenter cases={allCases ?? []} limit={5} surface="glass" />
          </div>

          {documents.length > 0 ? (
            <GlassCard hover={false} className="flex flex-col p-0">
              <DeskSectionHeader
                title={t.dashboard.letters}
                count={documents.length}
                className="border-white/40"
              />
              <ul className="divide-y divide-white/40">
                {documents.slice(0, 3).map((document) => (
                  <li key={document.id}>
                    <Link
                      href={`${localizedPath("/dashboard", locale)}?view=brief&doc=${document.id}`}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/40"
                    >
                      <FileText className="size-4 shrink-0 text-[color:var(--text-muted)]" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-[color:var(--text)]">
                        {document.original_filename}
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-[color:var(--accent)]">
                        {t.letterExplainer.open}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </GlassCard>
          ) : null}
        </div>

        <GlassCard hover={false} className="p-0">
          <Link
            href={`${localizedPath("/dashboard", locale)}?view=mehr`}
            className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-[color:var(--text)] transition-colors hover:bg-white/40 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-inset focus-visible:outline-none"
          >
            <span className="flex items-center gap-2">
              <Settings2 className="size-4 text-[color:var(--text-muted)]" aria-hidden="true" />
              {t.dashboard.more}
            </span>
            <ArrowRight className="size-4 text-[color:var(--text-muted)]" aria-hidden="true" />
          </Link>
        </GlassCard>
      </div>
    </div>
  )
}
