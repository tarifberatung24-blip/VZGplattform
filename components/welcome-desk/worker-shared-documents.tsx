"use client"

import { useState } from "react"
import { CheckCircle2, Download, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DeskStatusBadge } from "@/components/ui/desk"
import type { WorkerLanguage } from "@/lib/welcome-desk/checklist"
import { sharedDocumentStatus } from "@/lib/welcome-desk/shared-documents"
import { sharedDocumentsWorkerCopy } from "@/lib/welcome-desk/shared-documents-copy"
import type { SharedDocument } from "@/lib/welcome-desk/shared-documents-server"

const TOKEN_HEADER = "x-welcome-desk-invite"

/**
 * Documents the employer shared with the worker, with a receipt confirmation.
 * The invite token goes in a header; the file opens through a short-lived link.
 */
export function WorkerSharedDocuments({ token, language, items }: { token: string; language: WorkerLanguage; items: SharedDocument[] }) {
  const copy = sharedDocumentsWorkerCopy[language]
  const [documents, setDocuments] = useState(items)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const dateFormat = new Intl.DateTimeFormat(language === "de" ? "de-DE" : language === "ro" ? "ro-RO" : "bg-BG", { dateStyle: "medium" })

  async function open(id: string, download: boolean) {
    setError(null)
    // Open the tab inside the tap, before the request, so a popup blocker allows it.
    // ("noopener" would make window.open return null, so the opener is cut by hand.)
    const tab = download ? null : window.open("", "_blank")
    if (tab) tab.opener = null
    const response = await fetch(`/api/horizon/welcome-desk/worker-documents/${id}${download ? "?download=1" : ""}`, { headers: { [TOKEN_HEADER]: token }, cache: "no-store" }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as { url?: string }
    if (!response?.ok || !data?.url) {
      tab?.close()
      setError(copy.error)
      return
    }
    if (tab) tab.location.href = data.url
    else window.location.assign(data.url)
  }

  async function confirm(id: string) {
    setBusy(id)
    setError(null)
    const response = await fetch(`/api/horizon/welcome-desk/worker-documents/${id}`, { method: "POST", headers: { [TOKEN_HEADER]: token } }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as { acknowledgedAt?: string }
    setBusy(null)
    if (!response?.ok || !data?.acknowledgedAt) {
      setError(copy.error)
      return
    }
    setDocuments((current) => current.map((document) => (document.id === id ? { ...document, acknowledgedAt: data.acknowledgedAt ?? null } : document)))
  }

  return (
    <section aria-labelledby="employer-docs" className="space-y-2">
      <h2 id="employer-docs" className="text-sm font-semibold text-slate-900">{copy.title}</h2>
      {documents.length === 0 ? <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">{copy.empty}</p> : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {documents.map((document) => {
            const status = sharedDocumentStatus(document)
            return (
              <li key={document.id} className="space-y-2 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-900">{document.title}</span>
                    <span className="block text-xs text-slate-500">{copy.kinds[document.kind]} · {dateFormat.format(new Date(document.sharedAt))}</span>
                  </span>
                  {status === "acknowledged" ? <DeskStatusBadge tone="success">{copy.confirmed}</DeskStatusBadge> : status === "pending" ? <DeskStatusBadge tone="warning">{copy.pending}</DeskStatusBadge> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="min-h-11" onClick={() => void open(document.id, false)}>
                    <ExternalLink className="size-4" aria-hidden="true" />{copy.open}
                  </Button>
                  <Button type="button" variant="outline" className="min-h-11" onClick={() => void open(document.id, true)}>
                    <Download className="size-4" aria-hidden="true" />{copy.download}
                  </Button>
                  {status === "pending" ? (
                    <Button type="button" className="min-h-11" disabled={busy === document.id} onClick={() => void confirm(document.id)}>
                      <CheckCircle2 className="size-4" aria-hidden="true" />{copy.confirm}
                    </Button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
    </section>
  )
}
