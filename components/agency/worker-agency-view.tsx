"use client"

import Link from "next/link"
import { ArrowRight, FileText, HelpCircle, Mail, WalletCards } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { documentAction, type DocumentAction, type DocumentLike } from "@/lib/one/personal-center"
import { DeskActionCard, DeskCard, DeskEmpty, DeskPageHeader, DeskSectionHeader, DeskStatusBadge, deskPage, deskRail, type DeskTone } from "@/components/ui/desk"

export type WorkerContract = {
  id: string
  title: string
  provider_name: string | null
  cancellation_deadline?: string | null
}

const letterTone: Record<DocumentAction, DeskTone> = { review: "warning", start_analysis: "info", waiting: "neutral", none: "success" }

/**
 * The worker's "Agency" view: what a worker of a customer company needs and
 * nothing else. Own tariff contracts, an overview of received letters, and per
 * letter the one next step plus "what to do" (the letter-explain guide).
 * Same Desk components as the personal dashboard, so both views look alike.
 */
export function WorkerAgencyView({
  organizationName,
  contracts,
  documents,
  reviewCount,
}: {
  organizationName: string | null
  contracts: WorkerContract[]
  documents: DocumentLike[]
  reviewCount: number
}) {
  const { locale, t } = useLanguage()
  const copy = t.agency
  const guide = localizedPath("/guide", locale)
  const letterLabel: Record<DocumentAction, string> = {
    review: copy.letters.review,
    start_analysis: copy.letters.analyze,
    waiting: copy.letters.waiting,
    none: copy.letters.done,
  }
  const dateFormat = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })

  return (
    <div className={deskPage}>
      <div className={cn(deskRail, "space-y-4")}>
        <DeskPageHeader eyebrow={copy.tabs.agency} title={organizationName ?? copy.title} description={copy.description} />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DeskActionCard href="#vertraege" icon={WalletCards} label={copy.actions.contracts} />
          <DeskActionCard href="#briefe" icon={FileText} label={copy.actions.letters} hint={reviewCount > 0 ? String(reviewCount) : undefined} />
          <DeskActionCard href={localizedPath("/konto/integrationen/email", locale)} icon={Mail} label={copy.actions.email} />
          <DeskActionCard href={guide} icon={HelpCircle} label={copy.actions.whatToDo} />
        </div>

        <DeskCard id="vertraege" className="scroll-mt-24">
          <DeskSectionHeader
            title={copy.contracts.heading}
            count={contracts.length}
            action={<Link href={localizedPath("/vertraege", locale)} aria-label={copy.contracts.heading} className="text-slate-400 hover:text-slate-900"><ArrowRight className="size-4" aria-hidden="true" /></Link>}
          />
          {contracts.length === 0 ? (
            <DeskEmpty>{copy.contracts.empty}</DeskEmpty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {contracts.slice(0, 5).map((contract) => (
                <li key={contract.id}>
                  <Link href={localizedPath("/vertraege", locale)} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{contract.title}</span>
                      {contract.provider_name ? <span className="mt-0.5 block truncate text-xs text-slate-500">{contract.provider_name}</span> : null}
                    </span>
                    {contract.cancellation_deadline ? (
                      <DeskStatusBadge tone="warning">
                        {copy.contracts.deadline.replace("{date}", dateFormat.format(new Date(contract.cancellation_deadline)))}
                      </DeskStatusBadge>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DeskCard>

        <DeskCard id="briefe" className="scroll-mt-24">
          <DeskSectionHeader
            title={copy.letters.heading}
            count={documents.length}
            action={<Link href={localizedPath("/documents", locale)} aria-label={copy.letters.heading} className="text-slate-400 hover:text-slate-900"><ArrowRight className="size-4" aria-hidden="true" /></Link>}
          />
          {documents.length === 0 ? (
            <DeskEmpty>{copy.letters.empty}</DeskEmpty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {documents.map((document) => {
                const action = documentAction(document.processing_status)
                return (
                  <li key={document.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">{document.original_filename}</span>
                    <DeskStatusBadge tone={letterTone[action]}>{letterLabel[action]}</DeskStatusBadge>
                    <Link href={`${localizedPath("/dashboard", locale)}?view=brief&doc=${document.id}&from=agentur`} className="shrink-0 text-xs font-semibold text-slate-700 underline-offset-4 hover:underline">
                      {copy.letters.whatToDo}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </DeskCard>
      </div>
    </div>
  )
}
