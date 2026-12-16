"use client"

import { useState } from "react"
import dynamic from "next/dynamic"

import { Badge, GlassCard, PillButton, pillClassName } from "@/components/ui/desk"
import { useLanguage } from "@/lib/i18n/language-context"
import { emailConnectionCopy } from "@/lib/horizon/email/connect-copy"
import { firstTaskUiCopy } from "@/lib/onboarding/first-task"
import type { ContractExtractedData } from "@/lib/onboarding/contract-extraction"
import {
  createKuendigungInChat,
  prepareKuendigungSend,
  saveContractInChat,
  toEditableContractFields,
  type ChatKuendigungReady,
  type EditableContractFields,
  type SavedChatContract,
} from "@/lib/chat/contract-flow"

const SendPanel = dynamic(
  () => import("@/components/guide/send-panel").then((module) => module.SendPanel),
  { ssr: false },
)

const inputClass = "min-h-11 w-full rounded-2xl border border-white/60 bg-white/70 px-3 py-2 text-sm text-[color:var(--text)] placeholder:text-[color:var(--text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"

export function ContractWorkflowCard({
  documentId,
  filename,
  fields,
  holderName,
  holderDiffers,
  acknowledged,
  onAcknowledge,
  getCaseId,
  gmailConnected,
  connectHref,
  onContractSaved,
}: {
  documentId: string | null
  filename: string | null
  fields: ContractExtractedData
  holderName: string | null
  holderDiffers: boolean
  acknowledged: boolean
  onAcknowledge: () => void
  getCaseId: () => string | null
  gmailConnected: boolean
  connectHref: string
  onContractSaved?: (fields: EditableContractFields) => void
}) {
  const { locale, t } = useLanguage()
  const ui = firstTaskUiCopy[locale]
  const copy = t.chat.contractFlow
  const [form, setForm] = useState<EditableContractFields>(() => toEditableContractFields(fields, holderName))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{
    contract: SavedChatContract
    kuendigungTermin: string | null
    reminderDueAt: string | null
  } | null>(null)
  const [creating, setCreating] = useState(false)
  const [kuendigungError, setKuendigungError] = useState<string | null>(null)
  const [kuendigung, setKuendigung] = useState<ChatKuendigungReady | null>(null)

  function updateField(key: keyof EditableContractFields, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
    setSaved(null)
    setKuendigung(null)
    setKuendigungError(null)
  }

  async function saveContract() {
    if (saving || !documentId) return
    setSaving(true)
    setSaveError(null)
    try {
      const result = await saveContractInChat({
        documentId,
        filename,
        fields: form,
        caseId: getCaseId(),
        locale: locale === "de" ? "de" : "bg",
        title: form.provider.trim() || filename || undefined,
      })
      if (!result.ok) {
        setSaveError(copy.saveError)
        return
      }
      setSaved({
        contract: result.contract,
        kuendigungTermin: result.kuendigungTermin,
        reminderDueAt: result.reminderDueAt,
      })
      onContractSaved?.(form)
    } catch {
      setSaveError(copy.saveError)
    } finally {
      setSaving(false)
    }
  }

  async function createKuendigung() {
    if (creating || !saved) return
    const caseId = getCaseId()
    if (!caseId) {
      setKuendigungError(copy.caseMissing)
      return
    }
    setCreating(true)
    setKuendigungError(null)
    try {
      const result = await createKuendigungInChat({
        caseId,
        locale: locale === "de" ? "de" : "bg",
        contractId: saved.contract.id,
        fields: form,
      })
      if (result.status !== "ready") {
        setKuendigungError(result.status === "not_ready" ? copy.notReady : copy.kuendigungError)
        return
      }
      setKuendigung(result)
    } catch {
      setKuendigungError(copy.kuendigungError)
    } finally {
      setCreating(false)
    }
  }

  const field = (key: keyof EditableContractFields, label: string, options: { type?: string; placeholder?: string } = {}) => (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-[color:var(--text-muted)]">{label}</span>
      <input
        type={options.type ?? "text"}
        value={form[key]}
        onChange={(event) => updateField(key, event.target.value)}
        placeholder={options.placeholder}
        className={inputClass}
      />
    </label>
  )

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.editTitle}</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {field("provider", ui.provider)}
          {field("contractNumber", ui.contractNumber)}
          {field("customerName", ui.holder)}
          {field("startDate", ui.startDate, { type: "date" })}
          {field("endDate", ui.endDate, { type: "date" })}
          {field("noticePeriod", ui.noticePeriod)}
          {field("cancellationDeadline", ui.cancellationDeadline, { type: "date" })}
        </div>
      </div>

      {holderDiffers && !acknowledged ? (
        <div role="alert" className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-[color:var(--text)]">
          <p>{ui.holderMismatch.replace("{name}", form.customerName || holderName || ui.missingValue)}</p>
          <div className="flex flex-wrap gap-2">
            <PillButton variant="accent" onClick={onAcknowledge}>{ui.holderWillSign}</PillButton>
            <PillButton variant="glass" href={`/${locale}/konto/vollmacht?purpose=kuendigung`}>{ui.makeVollmacht}</PillButton>
          </div>
        </div>
      ) : null}
      {holderDiffers && acknowledged ? (
        <p role="status" className="text-xs text-[color:var(--text-muted)]">{ui.holderAcknowledged}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <PillButton variant="accent" disabled={saving || !documentId} onClick={() => void saveContract()}>
          {saving ? copy.saving : copy.save}
        </PillButton>
        {saveError ? <p role="alert" className="text-sm text-destructive">{saveError}</p> : null}
      </div>

      {saved ? (
        <div className="space-y-2 rounded-2xl border border-white/60 bg-white/50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="positive">{copy.saved}</Badge>
            <span className="text-sm font-semibold text-[color:var(--text)]">{saved.contract.title || saved.contract.provider}</span>
          </div>
          <p className="text-sm text-[color:var(--text)]">
            {copy.kuendigungTermin}: <span className="font-semibold">{saved.kuendigungTermin ?? ui.missingValue}</span>
          </p>
          {saved.reminderDueAt ? (
            <p role="status" className="text-xs text-[color:var(--text-muted)]">
              {copy.reminderNote.replace("{date}", saved.reminderDueAt)}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <PillButton variant="glass" disabled={creating} onClick={() => void createKuendigung()}>
              {creating ? copy.preparing : copy.cancelContract}
            </PillButton>
            {kuendigungError ? <p role="alert" className="text-sm text-destructive">{kuendigungError}</p> : null}
          </div>
        </div>
      ) : null}

      {kuendigung ? (
        <KuendigungResultCard
          result={kuendigung}
          gmailConnected={gmailConnected}
          connectHref={connectHref}
        />
      ) : null}
    </div>
  )
}

/** German Kündigung text with copy/download and the existing confirmed Gmail send path. */
export function KuendigungResultCard({
  result,
  gmailConnected,
  connectHref,
}: {
  result: ChatKuendigungReady
  gmailConnected: boolean
  connectHref: string
}) {
  const { locale, t } = useLanguage()
  const copy = t.chat.contractFlow
  const link = emailConnectionCopy[locale]
  const [copied, setCopied] = useState(false)
  const [downloadError, setDownloadError] = useState(false)
  const [recipient, setRecipient] = useState(result.recipient ?? "")
  const [sendPreparing, setSendPreparing] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [sendReady, setSendReady] = useState<{ caseId: string; draftId: string; recipient: string } | null>(null)

  async function copyLetter() {
    try {
      await navigator.clipboard.writeText(result.letter)
      setCopied(true)
    } catch {
      // Clipboard access can be refused; the text stays selectable.
    }
  }

  function downloadTxt() {
    const blob = new Blob([result.letter], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "Kuendigung.txt"
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  async function downloadPdf() {
    setDownloadError(false)
    try {
      const response = await fetch(`/api/horizon/cases/${result.caseId}/letter`, { cache: "no-store" })
      const payload = await response.json().catch(() => null) as { url?: unknown } | null
      if (!response.ok || typeof payload?.url !== "string") {
        setDownloadError(true)
        return
      }
      const anchor = document.createElement("a")
      anchor.href = payload.url
      anchor.download = "Kuendigung.pdf"
      anchor.rel = "noopener"
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    } catch {
      setDownloadError(true)
    }
  }

  async function prepareSend() {
    if (sendPreparing) return
    const value = recipient.trim()
    if (!value) {
      setSendError(copy.recipientRequired)
      return
    }
    setSendPreparing(true)
    setSendError(null)
    try {
      const prepared = await prepareKuendigungSend({
        caseId: result.caseId,
        draftId: result.draftId,
        recipient: value,
      })
      if (prepared.status !== "ready") {
        setSendError(prepared.status === "invalid_recipient" ? copy.invalidRecipient : copy.sendError)
        return
      }
      setSendReady({ caseId: prepared.caseId, draftId: prepared.draftId, recipient: prepared.recipient })
    } catch {
      setSendError(copy.sendError)
    } finally {
      setSendPreparing(false)
    }
  }

  return (
    <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">{copy.letterTitle}</Badge>
        <h3 className="text-sm font-semibold text-[color:var(--text)]">{result.subject}</h3>
      </div>
      <pre lang="de" className="max-h-72 overflow-auto rounded-2xl border border-white/60 bg-white/50 px-3 py-2 font-sans text-sm whitespace-pre-wrap text-[color:var(--text)]">{result.letter}</pre>
      <div className="flex flex-wrap gap-2">
        <PillButton variant="glass" onClick={() => void copyLetter()}>{copied ? copy.copied : copy.copy}</PillButton>
        <PillButton variant="glass" onClick={() => void downloadPdf()}>{copy.downloadPdf}</PillButton>
        <PillButton variant="glass" onClick={downloadTxt}>{copy.downloadTxt}</PillButton>
      </div>
      {downloadError ? <p role="alert" className="text-sm text-destructive">{copy.downloadError}</p> : null}

      <div className="space-y-2 border-t border-white/40 pt-3">
        <p className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.sendHeading}</p>
        {!gmailConnected ? (
          <a href={connectHref} className={pillClassName("glass")}>{link.connect}</a>
        ) : (
          <div className="space-y-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.recipientLabel}</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={recipient}
                onChange={(event) => {
                  setRecipient(event.target.value)
                  setSendReady(null)
                  setSendError(null)
                }}
                placeholder={copy.recipientPlaceholder}
                className={inputClass}
              />
            </label>
            <PillButton variant="accent" disabled={sendPreparing || !recipient.trim()} onClick={() => void prepareSend()}>
              {sendPreparing ? copy.preparingSend : copy.sendGmail}
            </PillButton>
            {sendError ? <p role="alert" className="text-sm text-destructive">{sendError}</p> : null}
            <p className="text-xs text-[color:var(--text-muted)]">{copy.notSentNote}</p>
            {sendReady ? (
              <div className="rounded-2xl border border-white/60 bg-white/50 p-3">
                <SendPanel caseId={sendReady.caseId} locale={locale} draftId={sendReady.draftId} />
              </div>
            ) : null}
          </div>
        )}
      </div>
    </GlassCard>
  )
}
