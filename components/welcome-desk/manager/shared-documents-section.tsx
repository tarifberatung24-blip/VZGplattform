"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { FileUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DeskStatusBadge, type DeskTone } from "@/components/ui/desk"
import { SHARED_DOCUMENT_KINDS, sharedDocumentStatus, type SharedDocumentKind, type SharedDocumentStatus } from "@/lib/welcome-desk/shared-documents"
import { sharedDocumentsStaffCopy } from "@/lib/welcome-desk/shared-documents-copy"
import type { SharedDocument } from "@/lib/welcome-desk/shared-documents-server"

const TONE: Record<SharedDocumentStatus, DeskTone> = { acknowledged: "success", pending: "warning", info: "neutral" }
const field = "min-h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-400"

/**
 * Document Center for one worker: the employer shares a contract, annex or
 * policy, and sees whether the worker confirmed receipt. Self-contained: reads
 * and writes through the shared-documents API.
 */
export function SharedDocumentsSection({ caseId, locale }: { caseId: string; locale: string }) {
  const copy = locale === "bg" ? sharedDocumentsStaffCopy.bg : sharedDocumentsStaffCopy.de
  const [documents, setDocuments] = useState<SharedDocument[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [kind, setKind] = useState<SharedDocumentKind>("contract")
  const [requiresAck, setRequiresAck] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const messageFor = useCallback((code: unknown) => {
    if (code === "SHARE_NOT_CONFIGURED") return copy.notConfigured
    if (code === "CASE_WITHOUT_ORGANIZATION") return copy.noOrganization
    if (typeof code === "string" && code.startsWith("FILE_")) return copy.fileError
    return copy.error
  }, [copy])

  const load = useCallback(async () => {
    const response = await fetch(`/api/horizon/welcome-desk/shared-documents?caseId=${encodeURIComponent(caseId)}`, { cache: "no-store" }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as { documents?: SharedDocument[]; code?: string }
    if (!response?.ok) {
      setLoadError(data?.code === "SHARE_NOT_CONFIGURED" || data?.code === "CASE_WITHOUT_ORGANIZATION" ? messageFor(data.code) : copy.failed)
      return
    }
    setLoadError(null)
    setDocuments(data.documents ?? [])
  }, [caseId, copy.failed, messageFor])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!file) return
    setBusy(true)
    setError(null)
    const form = new FormData()
    form.set("caseId", caseId)
    form.set("title", title)
    form.set("kind", kind)
    form.set("requiresAck", requiresAck ? "true" : "false")
    form.set("file", file)
    const response = await fetch("/api/horizon/welcome-desk/shared-documents", { method: "POST", body: form }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as { code?: string }
    setBusy(false)
    if (!response?.ok) {
      setError(messageFor(data?.code))
      return
    }
    setTitle("")
    setFile(null)
    setFormKey((value) => value + 1)
    await load()
  }

  const dateFormat = new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "de-DE", { dateStyle: "medium", timeStyle: "short" })

  return (
    <section aria-labelledby={`shared-docs-${caseId}`} className="space-y-3">
      <div>
        <h2 id={`shared-docs-${caseId}`} className="text-sm font-semibold text-slate-900">{copy.title}</h2>
        <p className="text-xs text-slate-500">{copy.hint}</p>
      </div>

      {loadError ? <p role="alert" className="text-sm text-red-600">{loadError}</p> : documents === null ? (
        <p className="text-sm text-slate-500">{copy.loading}</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-slate-500">{copy.empty}</p>
      ) : (
        <ul className="space-y-2">
          {documents.map((document) => {
            const status = sharedDocumentStatus(document)
            return (
              <li key={document.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                <div className="min-w-0">
                  <span className="block truncate text-sm text-slate-800">{document.title}</span>
                  <span className="block text-[11px] text-slate-500">
                    {copy.kinds[document.kind]} · {copy.sharedAt} {dateFormat.format(new Date(document.sharedAt))}
                    {document.acknowledgedAt ? ` · ${dateFormat.format(new Date(document.acknowledgedAt))}` : ""}
                  </span>
                </div>
                <DeskStatusBadge tone={TONE[status]}>{copy.status[status]}</DeskStatusBadge>
              </li>
            )
          })}
        </ul>
      )}

      {loadError === copy.notConfigured || loadError === copy.noOrganization ? null : (
        <form key={formKey} onSubmit={(event) => void submit(event)} className="space-y-2 rounded-lg border border-slate-200 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">{copy.fieldTitle}</span>
              <input className={field} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-slate-700">{copy.fieldKind}</span>
              <select className={field} value={kind} onChange={(event) => setKind(event.target.value as SharedDocumentKind)}>
                {SHARED_DOCUMENT_KINDS.map((value) => <option key={value} value={value}>{copy.kinds[value]}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-slate-700">{copy.fieldFile}</span>
              <input className="block min-h-11 w-full text-sm" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required />
            </label>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="size-4" checked={requiresAck} onChange={(event) => setRequiresAck(event.target.checked)} />
            {copy.requiresAck}
          </label>
          {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
          <Button type="submit" disabled={busy || !file || !title.trim()} className="min-h-11">
            <FileUp className="size-4" aria-hidden="true" />
            {busy ? copy.sharing : copy.share}
          </Button>
        </form>
      )}
    </section>
  )
}
