"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, BellRing, Check, Copy, HelpCircle, Loader2, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { DeskCard, DeskPageHeader, DeskSectionHeader, DeskStatusBadge, deskPage, deskRail, type DeskTone } from "@/components/ui/desk"
import { daysUntil, resolveUrgency, type StoredLetterExplanation, type Urgency } from "@/lib/letters/explanation"
import type { LetterDeadlineState } from "@/lib/letters/deadline-guard"
import { ReplyDraftSend } from "@/components/letters/reply-draft-send"

/** Same floor as the server's OCR check (`LOW_OCR_CONFIDENCE`); kept here to stay client-safe. */
const LOW_CONFIDENCE = 0.6

type State =
  | { kind: "loading" }
  | { kind: "ready"; result: StoredLetterExplanation; suggestedRecipient?: string | null }
  | { kind: "no_text" }
  | { kind: "too_many_pages" }
  | { kind: "unavailable" }
  | { kind: "rate_limited" }

const urgencyTone: Record<Urgency, DeskTone> = { high: "danger", medium: "warning", low: "success" }

/**
 * "Brief verstehen": one letter explained in the user's language. The
 * explanation is generated once on the server and stored; opening the page
 * again shows the stored one. The German reply can be copied or handed to the
 * existing send pipeline with explicit confirmations.
 */
export function LetterExplainerView({
  documentId,
  filename,
  initial,
  backHref,
  initialDeadline = { done: false, overrideDate: null },
  initialSuggestedRecipient = null,
  gmailConnected = false,
}: {
  documentId: string
  filename: string
  initial: StoredLetterExplanation | null
  backHref: string
  /** The user's "done / corrected date" for this letter (deadline guard). */
  initialDeadline?: LetterDeadlineState
  /** The authority address found in the letter, if any; editable in the reply send form. */
  initialSuggestedRecipient?: string | null
  /** Whether the user's Gmail mailbox is connected (connect link + mailto fallback otherwise). */
  gmailConnected?: boolean
}) {
  const { locale, t } = useLanguage()
  const copy = t.letterExplainer
  const [state, setState] = useState<State>(initial ? { kind: "ready", result: initial, suggestedRecipient: initialSuggestedRecipient } : { kind: "loading" })
  const [done, setDone] = useState<Record<number, boolean>>({})
  const [copied, setCopied] = useState(false)
  const [deadlineState, setDeadlineState] = useState<LetterDeadlineState>(initialDeadline)
  const [editingDate, setEditingDate] = useState(false)
  const [dateInput, setDateInput] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const started = useRef(false)

  const saveDeadline = useCallback(async (action: "done" | "undo" | "set_date", date?: string) => {
    setSaving(true)
    setSaveFailed(false)
    try {
      const response = await fetch(`/api/documents/${documentId}/deadline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "set_date" ? { action, date: date ?? "" } : { action }),
      })
      const payload = await response.json().catch(() => ({})) as { state?: LetterDeadlineState }
      if (response.ok && payload.state) {
        setDeadlineState(payload.state)
        setEditingDate(false)
      } else {
        setSaveFailed(true)
      }
    } catch {
      setSaveFailed(true)
    } finally {
      setSaving(false)
    }
  }, [documentId])

  const explain = useCallback(async () => {
    setState({ kind: "loading" })
    try {
      const response = await fetch("/api/documents/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, locale }),
      })
      const payload = await response.json().catch(() => ({})) as { status?: string; code?: string; result?: StoredLetterExplanation; suggestedRecipient?: string | null }
      if (response.ok && payload.status === "ready" && payload.result) setState({ kind: "ready", result: payload.result, suggestedRecipient: typeof payload.suggestedRecipient === "string" ? payload.suggestedRecipient : null })
      else if (response.status === 429) setState({ kind: "rate_limited" })
      else if (payload.status === "no_text") setState({ kind: "no_text" })
      else if (payload.status === "too_many_pages") setState({ kind: "too_many_pages" })
      else setState({ kind: "unavailable" })
    } catch {
      setState({ kind: "unavailable" })
    }
  }, [documentId, locale])

  useEffect(() => {
    if (initial || started.current) return
    started.current = true
    void explain()
  }, [initial, explain])

  const dateFormat = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })
  const back = (
    <Link href={backHref} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
      <ArrowLeft className="size-4" aria-hidden="true" />{copy.back}
    </Link>
  )

  if (state.kind !== "ready") {
    const message = state.kind === "loading" ? copy.loading : state.kind === "no_text" ? copy.noText : state.kind === "too_many_pages" ? copy.tooManyPages : state.kind === "rate_limited" ? copy.rateLimited : copy.unavailable
    return (
      <div className={deskPage}>
        <div className={cn(deskRail, "max-w-[760px] space-y-4")}>
          <DeskPageHeader eyebrow={copy.eyebrow} title={filename} action={back} />
          <DeskCard className="p-4">
            <p role="status" className="flex items-center gap-2 text-sm text-slate-700">
              {state.kind === "loading" ? <Loader2 className="size-4 animate-spin text-slate-400" aria-hidden="true" /> : null}
              {message}
            </p>
          </DeskCard>
          {state.kind === "loading" ? null : (
            <DeskCard>
              <DeskSectionHeader title={copy.fallback.heading} />
              <ol className="list-decimal space-y-2 px-8 py-4 text-sm text-slate-700">
                {copy.fallback.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3">
                <Link href={localizedPath("/guide", locale)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 underline-offset-4 hover:underline">
                  <HelpCircle className="size-4" aria-hidden="true" />{copy.fallback.guide}
                </Link>
                {state.kind === "unavailable" ? (
                  <button type="button" onClick={() => void explain()} className="ml-auto text-sm font-medium text-slate-600 underline-offset-4 hover:underline">{copy.retry}</button>
                ) : null}
              </div>
            </DeskCard>
          )}
          <p className="text-xs text-slate-400">{copy.disclaimer}</p>
        </div>
      </div>
    )
  }

  const e = state.result.explanation
  // The date the user corrected wins over the one read from the letter.
  const deadline = deadlineState.overrideDate ?? e.deadline
  const days = deadline ? daysUntil(deadline, new Date()) : null
  const urgency = resolveUrgency(e.urgency, days)
  const daysText = days === null ? null
    : days < 0 ? copy.deadline.overdue.replace("{days}", String(-days))
      : days === 0 ? copy.deadline.today
        : copy.deadline.daysLeft.replace("{days}", String(days))

  async function copyReply() {
    if (!e.replyDraftDe) return
    try {
      await navigator.clipboard.writeText(e.replyDraftDe)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={deskPage}>
      <div className={cn(deskRail, "max-w-[760px] space-y-4")}>
        <DeskPageHeader eyebrow={copy.eyebrow} title={e.subject || filename} description={[copy.senderTypes[e.senderType], e.senderName].filter(Boolean).join(" · ")} action={back} />

        <DeskCard className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <DeskStatusBadge tone={urgencyTone[urgency]} className="text-xs">{copy.urgency[urgency]}</DeskStatusBadge>
            {deadline ? (
              <DeskStatusBadge tone={deadlineState.done ? "neutral" : days !== null && days <= 7 ? "danger" : "neutral"} className="text-xs">
                {copy.deadline.label.replace("{date}", dateFormat.format(new Date(`${deadline}T00:00:00Z`)))}{daysText && !deadlineState.done ? ` · ${daysText}` : ""}
              </DeskStatusBadge>
            ) : (
              <DeskStatusBadge className="text-xs">{copy.deadline.none}</DeskStatusBadge>
            )}
            {deadline && deadlineState.done ? (
              <DeskStatusBadge tone="success" className="text-xs">
                <Check className="size-3.5" aria-hidden="true" />{copy.deadline.done}
              </DeskStatusBadge>
            ) : null}
          </div>

          {editingDate ? (
            <form
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
              onSubmit={(event) => { event.preventDefault(); if (dateInput) void saveDeadline("set_date", dateInput) }}
            >
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                {copy.deadline.dateLabel}
                <input
                  type="date"
                  required
                  value={dateInput}
                  onChange={(event) => setDateInput(event.target.value)}
                  className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
                />
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={saving || !dateInput} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{copy.deadline.save}</button>
                <button type="button" onClick={() => setEditingDate(false)} className="min-h-11 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">{copy.deadline.cancel}</button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {deadline && !deadlineState.done ? (
                <>
                  <p className="flex w-full items-center gap-1.5 text-xs text-slate-600 sm:w-auto sm:flex-1">
                    <BellRing className="size-3.5" aria-hidden="true" />{copy.deadline.remind}
                  </p>
                  <button type="button" disabled={saving} onClick={() => void saveDeadline("done")} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
                    <Check className="size-4" aria-hidden="true" />{copy.deadline.done}
                  </button>
                </>
              ) : null}
              {deadline && deadlineState.done ? (
                <button type="button" disabled={saving} onClick={() => void saveDeadline("undo")} className="min-h-11 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">{copy.deadline.undo}</button>
              ) : null}
              <button
                type="button"
                onClick={() => { setDateInput(deadline ?? ""); setEditingDate(true) }}
                className="min-h-11 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {deadline ? copy.deadline.wrong : copy.deadline.add}
              </button>
            </div>
          )}
          {saveFailed ? <p role="alert" className="text-xs text-red-700">{copy.deadline.saveFailed}</p> : null}
        </DeskCard>

        {e.confidence < LOW_CONFIDENCE ? (
          <DeskCard className="flex items-start gap-2 border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p role="status">{copy.lowConfidence}</p>
          </DeskCard>
        ) : null}

        <DeskCard>
          <DeskSectionHeader title={copy.meaning} />
          <p className="whitespace-pre-line px-4 py-4 text-sm leading-6 text-slate-800">{e.meaning}</p>
        </DeskCard>

        {e.legalBasis ? (
          <DeskCard>
            <DeskSectionHeader title={copy.legalBasis} />
            <p className="px-4 py-4 text-sm leading-6 text-slate-800">{e.legalBasis}</p>
          </DeskCard>
        ) : null}

        {e.options?.length ? (
          <DeskCard>
            <DeskSectionHeader title={copy.options} count={e.options.length} />
            <ul className="list-disc space-y-1 px-8 py-4 text-sm leading-6 text-slate-800">
              {e.options.map((option) => <li key={option}>{option}</li>)}
            </ul>
          </DeskCard>
        ) : null}

        <DeskCard>
          <DeskSectionHeader title={copy.steps} count={e.nextSteps.length} />
          <ul className="divide-y divide-slate-100">
            {e.nextSteps.map((step, index) => (
              <li key={`${index}-${step}`}>
                <label className="flex cursor-pointer items-start gap-3 px-4 py-3 text-sm text-slate-800">
                  <input type="checkbox" className="mt-0.5 size-4 accent-slate-900" checked={Boolean(done[index])} onChange={() => setDone((current) => ({ ...current, [index]: !current[index] }))} />
                  <span className={cn(done[index] && "text-slate-400 line-through")}>{step}</span>
                </label>
              </li>
            ))}
          </ul>
        </DeskCard>

        {e.consequences ? (
          <DeskCard>
            <DeskSectionHeader title={copy.consequences} />
            <p className="whitespace-pre-line px-4 py-4 text-sm leading-6 text-slate-800">{e.consequences}</p>
          </DeskCard>
        ) : null}

        {e.replyDraftDe ? (
          <DeskCard>
            <DeskSectionHeader
              title={copy.reply.heading}
              action={(
                <button type="button" onClick={() => void copyReply()} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                  {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                  {copied ? copy.reply.copied : copy.reply.copy}
                </button>
              )}
            />
            <pre lang="de" className="max-h-80 overflow-auto whitespace-pre-wrap px-4 py-4 font-sans text-sm leading-6 text-slate-800">{e.replyDraftDe}</pre>
            <div className="border-t border-slate-100 px-4 py-3">
              <ReplyDraftSend
                documentId={documentId}
                explanation={e}
                suggestedRecipient={state.suggestedRecipient ?? null}
                gmailConnected={gmailConnected}
              />
            </div>
            <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">{copy.reply.hint}</p>
          </DeskCard>
        ) : null}

        <p className="text-xs text-slate-400">{copy.disclaimer}</p>
      </div>
    </div>
  )
}
