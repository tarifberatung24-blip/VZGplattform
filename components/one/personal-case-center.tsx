"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { caseStatusLabel, caseTitleLabel } from "@/lib/horizon/guide/copy"
import { caseNextStep, caseStatusTone, partitionCases, type CaseLike } from "@/lib/one/personal-center"
import { getOneCenterCopy } from "@/lib/one/copy"
import { DeskCard, DeskEmpty, DeskSectionHeader, DeskStatusBadge, GlassCard } from "@/components/ui/desk"

/**
 * The owner's cases as one quiet list.
 *
 * Cases that wait for the person come first, then the ones the team is moving.
 * Each row carries the canonical status word and exactly one next step, and
 * opens the existing guide workspace. The list does not create, advance or
 * close a case by itself.
 */
export function PersonalCaseCenter({ cases, limit, surface = "desk" }: { cases: CaseLike[]; limit?: number; surface?: "desk" | "glass" }) {
  const { locale } = useLanguage()
  const copy = getOneCenterCopy(locale)
  const openCases = cases.filter((item) => item.status !== "completed" && item.status !== "cancelled")
  const { waitingForUser, inProgress } = partitionCases(openCases)
  const ordered = [...waitingForUser, ...inProgress].slice(0, limit ?? openCases.length)
  const glass = surface === "glass"

  const body = (
    <>
      <DeskSectionHeader
        title={copy.cases.heading}
        count={ordered.length}
        className={glass ? "border-white/40" : undefined}
      />
      {ordered.length === 0 ? (
        <DeskEmpty>{copy.cases.empty}</DeskEmpty>
      ) : (
        <ul className={glass ? "divide-y divide-white/40" : "divide-y divide-slate-100"}>
          {ordered.map((item) => (
            <li key={item.id}>
              <Link
                href={localizedPath(`/guide/${item.id}`, locale)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 transition-colors",
                  glass
                    ? "hover:bg-white/40"
                    : "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-900/30 focus-visible:ring-inset focus-visible:outline-none",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900">
                    {caseTitleLabel(locale, item.title)}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">
                    {caseNextStep(locale, item.status)}
                  </span>
                </span>
                <DeskStatusBadge tone={caseStatusTone(item.status)}>
                  {caseStatusLabel(locale, item.status)}
                </DeskStatusBadge>
                <ArrowRight className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )

  return glass ? (
    <GlassCard hover={false} className="p-0">
      {body}
    </GlassCard>
  ) : (
    <DeskCard>{body}</DeskCard>
  )
}
