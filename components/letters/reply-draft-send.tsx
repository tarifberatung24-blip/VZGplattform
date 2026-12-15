"use client"

import { useId, useState, useTransition } from "react"
import dynamic from "next/dynamic"
import { Mail, SendHorizontal } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { prepareLetterReplyDraft } from "@/lib/letters/reply-draft-actions"
import { buildMailtoHref, replyDraftSubject } from "@/lib/letters/reply-draft"
import type { LetterExplanation } from "@/lib/letters/explanation"

const SendPanel = dynamic(
  () => import("@/components/guide/send-panel").then((module) => module.SendPanel),
  { ssr: false },
)

export type ReplyDraftSendProps = {
  documentId: string
  explanation: Pick<LetterExplanation, "senderName" | "subject" | "replyDraftDe">
  suggestedRecipient?: string | null
  gmailConnected?: boolean
  caseId?: string | null
}

/**
 * Sends the German reply draft through the existing send pipeline: the draft is
 * saved as an approved case draft, then the existing SendPanel asks for the
 * recipient confirmation and the explicit send confirmation. The recipient is
 * prefilled from the letter when found, and stays editable; without Gmail the
 * connect flow and a prefilled mailto: fallback are shown alongside copying.
 */
export function ReplyDraftSend({
  documentId,
  explanation,
  suggestedRecipient = null,
  gmailConnected = false,
  caseId = null,
}: ReplyDraftSendProps) {
  const { locale, t } = useLanguage()
  const copy = t.letterExplainer.reply
  const inputId = useId()
  const [recipient, setRecipient] = useState(suggestedRecipient ?? "")
  const [prepared, setPrepared] = useState<{ caseId: string; draftId: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const body = explanation.replyDraftDe ?? ""
  const subject = replyDraftSubject(explanation)
  const mailtoHref = buildMailtoHref({ to: recipient, subject, body })

  if (!body.trim()) return null

  const errorText =
    error === "invalid_recipient"
      ? copy.invalidRecipient
      : error
        ? copy.prepareFailed
        : null

  function prepare() {
    const value = recipient.trim()
    if (!value) {
      setError("invalid_recipient")
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await prepareLetterReplyDraft({
        documentId,
        caseId,
        recipient: value,
        locale,
      })
      if (result.status === "ready") {
        setPrepared({ caseId: result.caseId, draftId: result.draftId })
      } else {
        setPrepared(null)
        setError(result.status)
      }
    })
  }

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className="space-y-1">
        <label htmlFor={inputId} className="block text-xs font-medium text-slate-700">
          {copy.recipientLabel}
        </label>
        <input
          id={inputId}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={recipient}
          onChange={(event) => {
            setRecipient(event.target.value)
            setPrepared(null)
            setError(null)
          }}
          placeholder={copy.recipientPlaceholder}
          className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:outline-none"
        />
        <p className="text-xs text-slate-500">{copy.recipientHint}</p>
      </div>

      {!gmailConnected ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={localizedPath("/konto/integrationen/email", locale)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Mail className="size-3.5" aria-hidden="true" />
              {copy.connectGmail}
            </a>
            <a
              href={mailtoHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copy.mailto}
            </a>
          </div>
          <p className="text-xs text-slate-500">{copy.noGmail}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={prepare}
          disabled={pending || !recipient.trim()}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          <SendHorizontal className="size-3.5" aria-hidden="true" />
          {pending ? copy.preparing : copy.prepare}
        </button>
      </div>

      {errorText ? <p role="alert" className="text-xs text-red-700">{errorText}</p> : null}

      {prepared ? (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <SendPanel caseId={prepared.caseId} locale={locale} draftId={prepared.draftId} />
        </div>
      ) : null}
    </div>
  )
}
