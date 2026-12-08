"use client"

import { Check, Download, ExternalLink, Link2, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { stepShortLabel } from "@/lib/welcome-desk/pilot-copy"
import {
  PILL_STYLES,
  STATUS_CYCLE,
  caseProgress,
  displayName,
  type CaseDocument,
  type ChecklistStatus,
  type ManagerCopy,
  type SiteCase,
} from "./types"
import { PayrollSection } from "./payroll-section"

export function ManagerCaseSheet({
  copy,
  locale,
  selectedCase,
  documents,
  documentsLoading,
  documentsFailed,
  copiedId,
  statusLabels,
  onClose,
  onCopyInvite,
  onNewLink,
  onSetStatus,
}: {
  copy: ManagerCopy
  locale: string
  selectedCase: SiteCase | null
  documents: CaseDocument[]
  documentsLoading: boolean
  documentsFailed: boolean
  copiedId: string | null
  statusLabels: Record<ChecklistStatus, string>
  onClose: () => void
  onCopyInvite: (caseId: string) => void
  onNewLink: (caseId: string) => void
  onSetStatus: (caseId: string, stepKey: string, status: ChecklistStatus) => void
}) {
  const lang = locale === "bg" ? "bg" : "de"
  const shortLabels = stepShortLabel[lang] ?? stepShortLabel.de
  const progress = selectedCase ? caseProgress(selectedCase.checklist) : null

  return (
    <Sheet open={Boolean(selectedCase)} onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent side="right" showCloseButton={false} className="w-full overflow-y-auto bg-white sm:max-w-lg">
        {selectedCase && progress ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={copy.close}
              onClick={onClose}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-900"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
            <SheetHeader className="border-b border-slate-100 pr-12">
              <SheetTitle className="text-slate-900">{displayName(selectedCase.title)}</SheetTitle>
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <span>{selectedCase.institution ?? copy.siteUnknown}</span>
                <span className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[11px]">
                  {(selectedCase.language || "—").toUpperCase()}
                </span>
                <span className="text-xs tabular-nums text-slate-400">{progress.percent}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn("h-full rounded-full", progress.blocked > 0 ? "bg-red-500" : "bg-emerald-500")}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </SheetHeader>

            <div className="space-y-6 p-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onCopyInvite(selectedCase.id)}
                  className="border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                >
                  {copiedId === selectedCase.id ? (
                    <Check className="size-4 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Link2 className="size-4" aria-hidden="true" />
                  )}
                  {copiedId === selectedCase.id ? copy.copied : copy.copyLink}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onNewLink(selectedCase.id)}
                  className="text-slate-500 hover:text-slate-900"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  {copy.newLink}
                </Button>
              </div>

              <section>
                <h2 className="mb-3 text-sm font-semibold text-slate-900">{copy.checklist}</h2>
                <div className="space-y-2">
                  {selectedCase.checklist.map((step) => (
                    <div key={step.key} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                      <span className="min-w-0 truncate text-sm text-slate-700">{shortLabels[step.key] ?? step.key}</span>
                      <select
                        aria-label={`${shortLabels[step.key] ?? step.key}: ${statusLabels[step.status]}`}
                        value={step.status}
                        onChange={(event) => onSetStatus(selectedCase.id, step.key, event.target.value as ChecklistStatus)}
                        className={cn("shrink-0 rounded-full border-0 px-2 py-1 text-xs font-medium outline-none", PILL_STYLES[step.status])}
                      >
                        {STATUS_CYCLE.map((status) => (
                          <option key={status} value={status}>{statusLabels[status]}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </section>

              <PayrollSection
                caseId={selectedCase.id}
                locale={locale}
                refreshKey={selectedCase.checklist.map((step) => step.status).join(",")}
              />

              <section>
                <h2 className="mb-3 text-sm font-semibold text-slate-900">{copy.documents}</h2>
                {documentsLoading ? (
                  <p className="text-sm text-slate-400">{copy.loadingDocuments}</p>
                ) : documentsFailed ? (
                  <p role="alert" className="text-sm text-red-600">{copy.failed}</p>
                ) : documents.length === 0 ? (
                  <p className="text-sm text-slate-400">{copy.noDocuments}</p>
                ) : (
                  <ul className="space-y-2">
                    {documents.map((document) => (
                      <li key={document.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                        <span className="min-w-0 truncate text-sm text-slate-700" title={document.name}>{document.name}</span>
                        <span className="flex shrink-0 gap-1">
                          <a
                            className="inline-flex size-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-900"
                            aria-label={copy.viewDocument}
                            href={document.viewUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink className="size-4" aria-hidden="true" />
                          </a>
                          <a
                            className="inline-flex size-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-900"
                            aria-label={copy.downloadDocument}
                            href={document.downloadUrl}
                          >
                            <Download className="size-4" aria-hidden="true" />
                          </a>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
