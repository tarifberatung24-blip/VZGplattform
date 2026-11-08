"use client"

import Link from "next/link"
import { FileSearch, FileText, ScanLine } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { getOneCenterCopy } from "@/lib/one/copy"
import { documentAction, documentsNeedingUser, type DocumentLike } from "@/lib/one/personal-center"

/**
 * HORIZON ONE — the personal document center.
 *
 * One list of the owner's documents, each with the single next step it needs,
 * derived from its stored status (see `lib/one/personal-center.ts`). It links to
 * the existing document workspace for the actual review; it does not reimplement
 * upload, extraction or review. A document whose classification is unknown says
 * nothing about its type rather than guessing one.
 */
export function PersonalDocumentCenter({ documents }: { documents: DocumentLike[] }) {
  const { locale } = useLanguage()
  const copy = getOneCenterCopy(locale)
  const needing = documentsNeedingUser(documents)
  const workspaceHref = localizedPath("/documents", locale)

  return (
    <section className="paper mt-6 p-5" aria-labelledby="one-documents-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{copy.documents.heading}</p>
          <h2 id="one-documents-title" className="mt-1 text-xl font-semibold tracking-tight">{copy.documents.heading}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{copy.documents.intro}</p>
        </div>
        {needing.length > 0 ? (
          <p className="shrink-0 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
            {copy.documents.countReview(needing.length)}
          </p>
        ) : null}
      </div>

      <div className="mt-4 divide-y divide-border border-y border-border">
        {documents.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">{copy.documents.empty}</p>
        ) : (
          documents.map((document) => {
            const action = documentAction(document.processing_status)
            const needsReview = action === "review"
            const startAnalysis = action === "start_analysis"
            const label = needsReview
              ? copy.documents.reviewAction
              : startAnalysis
                ? copy.documents.analyzeAction
                : action === "waiting"
                  ? copy.documents.waitingLabel
                  : copy.documents.noneLabel
            return (
              <div key={document.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  {needsReview ? <FileSearch className="size-4 shrink-0 text-primary" aria-hidden="true" /> : startAnalysis ? <ScanLine className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                  <p className="truncate text-sm font-medium text-foreground">{document.original_filename}</p>
                </div>
                {needsReview || startAnalysis ? (
                  <Link href={workspaceHref} className="shrink-0 text-xs font-semibold text-primary underline-offset-4 hover:underline">
                    {label}
                  </Link>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
                )}
              </div>
            )
          })
        )}
      </div>

      <Link href={workspaceHref} className="mt-4 inline-flex min-h-9 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
        {copy.documents.openWorkspace}
      </Link>
    </section>
  )
}
