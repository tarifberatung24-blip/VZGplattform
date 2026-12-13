"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Copy, HelpCircle, Loader2, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { DeskCard, DeskPageHeader, DeskSectionHeader, DeskStatusBadge, deskPage, deskRail, type DeskTone } from "@/components/ui/desk"
import { daysUntil, resolveUrgency, type StoredLetterExplanation, type Urgency } from "@/lib/letters/explanation"

/** Same floor as the server's OCR check (`LOW_OCR_CONFIDENCE`); kept here to stay client-safe. */
const LOW_CONFIDENCE = 0.6

type State =
  | { kind: "loading" }
  | { kind: "ready"; result: StoredLetterExplanation }
  | { kind: "no_text" }
  | { kind: "too_many_pages" }
  | { kind: "unavailable" }
  | { kind: "rate_limited" }

const urgencyTone: Record<Urgency, DeskTone> = { high: "danger", medium: "warning", low: "success" }

/**
 * "Brief verstehen": one letter explained in the user's language. The
 * explanation is generated once on the server and stored; opening the page
 * again shows the stored one. The German reply is only copied, never sent.
 */
export function LetterExplainerView({
  documentId,
  filename,
  initial,
  backHref,
}: {
  documentId: string
  filename: string
  initial: StoredLetterExplanation | null
  backHref: string
}) {
  const { locale, t } = useLanguage()
  const copy = t.letterExplainer
  const [state, setState] = useState<State>(initial ? { kind: "ready", result: initial } : { kind: "loading" })
  const [done, setDone] = useState<Record<number, boolean>>({})
  const [copied, setCopied] = useState(false)
  const started = useRef(false)

  const explain = useCallback(async () => {
    setState({ kind: "loading" })
    try {
      const response = await fetch("/api/documents/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, locale }),
      })
      const payload = await response.json().catch(() => ({})) as { status?: string; code?: string; result?: StoredLetterExplanation }
      if (response.ok && payload.status === "ready" && payload.result) setState({ kind: "ready", result: payload.result })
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
  const days = e.deadline ? daysUntil(e.deadline, new Date()) : null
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

        <DeskCard className="flex flex-wrap items-center gap-2 p-4">
          <DeskStatusBadge tone={urgencyTone[urgency]} className="text-xs">{copy.urgency[urgency]}</DeskStatusBadge>
          {e.deadline ? (
            <DeskStatusBadge tone={days !== null && days <= 7 ? "danger" : "neutral"} className="text-xs">
              {copy.deadline.label.replace("{date}", dateFormat.format(new Date(`${e.deadline}T00:00:00Z`)))}{daysText ? ` · ${daysText}` : ""}
            </DeskStatusBadge>
          ) : (
            <DeskStatusBadge className="text-xs">{copy.deadline.none}</DeskStatusBadge>
          )}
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
            <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">{copy.reply.hint}</p>
          </DeskCard>
        ) : null}

        <p className="text-xs text-slate-400">{copy.disclaimer}</p>
      </div>
    </div>
  )
}
