"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  BUILTIN_TEMPLATES,
  TEMPLATE_VARIABLES,
  renderTemplate,
  templateVariables,
  type BuiltinTemplateKey,
  type TemplateSendPayload,
  type TemplateVariable,
} from "@/lib/welcome-desk/message-templates"
import {
  languageTag,
  pulseLabel,
  PULSE_STYLES,
  type LiveMessage,
  type LiveWorker,
  type ManagerCopy,
  type Pulse,
} from "./types"

const CARD = "rounded-xl border border-slate-200 bg-white"

export function ManagerLive({
  copy,
  locale,
  workers,
  caseId,
  messages,
  siteFilter,
  sites,
  reply,
  replyPending,
  originalVisible,
  query,
  onSelectCase,
  onSiteFilter,
  onReplyChange,
  onSendReply,
  onToggleOriginal,
}: {
  copy: ManagerCopy
  locale: string
  workers: LiveWorker[]
  caseId: string | null
  messages: LiveMessage[]
  siteFilter: string
  sites: string[]
  reply: string
  replyPending: boolean
  originalVisible: Record<string, boolean>
  query: string
  onSelectCase: (caseId: string) => void
  onSiteFilter: (site: string) => void
  onReplyChange: (value: string) => void
  onSendReply: (event: FormEvent<HTMLFormElement>, template?: TemplateSendPayload) => void
  onToggleOriginal: (messageId: string) => void
}) {
  const term = query.trim().toLowerCase()
  const visible = workers.filter(
    (worker) => (!siteFilter || worker.site === siteFilter)
      && (!term || worker.name.toLowerCase().includes(term) || worker.site.toLowerCase().includes(term)),
  )
  const selected = workers.find((worker) => worker.caseId === caseId) ?? null
  const [templateKey, setTemplateKey] = useState<BuiltinTemplateKey | "">("")
  const [templateValues, setTemplateValues] = useState<Record<TemplateVariable, string>>({
    name: "",
    site: "",
    date: "",
    time: "",
    contact_person: "",
  })
  useEffect(() => {
    setTemplateValues({
      name: selected?.name ?? "",
      site: selected?.site ?? "",
      date: "",
      time: "",
      contact_person: "",
    })
  }, [caseId, selected?.name, selected?.site])
  const template = BUILTIN_TEMPLATES.find((item) => item.key === templateKey)
  const templateLanguage = selected?.language ?? "de"
  const templateFields = template
    ? templateVariables(template.body[templateLanguage]).filter(
      (field): field is TemplateVariable => TEMPLATE_VARIABLES.some((known) => known === field),
    )
    : []
  const templatePreview = template ? renderTemplate(template.body[templateLanguage], templateValues) : null
  const lastWorkerMessage = [...messages].reverse().find((message) => message.sender_role === "worker")
  const replyTargetLang = lastWorkerMessage
    ? lastWorkerMessage.original_lang.toUpperCase()
    : selected
      ? languageTag(selected)
      : "DE"

  return (
    <div className="grid min-h-[65vh] gap-4 lg:grid-cols-[minmax(16rem,0.85fr)_minmax(0,1.6fr)]">
      <section className={cn(CARD, "flex min-h-0 min-w-0 flex-col")}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5">
          <h2 className="text-sm font-semibold text-slate-900">{copy.navLiveOps}</h2>
          <label className="sr-only" htmlFor="live-ops-site">{copy.liveSite}</label>
          <select
            id="live-ops-site"
            value={siteFilter}
            onChange={(event) => onSiteFilter(event.target.value)}
            className="max-w-36 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-600 outline-none focus:border-slate-300"
          >
            <option value="">{copy.liveAllSites}</option>
            {sites.map((site) => <option key={site} value={site}>{site}</option>)}
          </select>
        </div>
        {visible.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-400">{copy.liveEmpty}</p>
        ) : (
          <ul className="space-y-1 overflow-y-auto p-2">
            {visible.map((worker) => {
              const alert = worker.statusTag === "issue" || worker.latestSenderRole === "worker"
              return (
                <li key={worker.caseId}>
                  <button
                    type="button"
                    onClick={() => onSelectCase(worker.caseId)}
                    className={cn(
                      "w-full rounded-lg border p-3 text-left transition-colors",
                      caseId === worker.caseId
                        ? "border-slate-300 bg-slate-50"
                        : "border-transparent hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">{worker.name}</span>
                        {alert ? <span aria-label={copy.liveStatusIssue} className="size-2 shrink-0 rounded-full bg-red-500" /> : null}
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                          {languageTag(worker)}
                        </span>
                      </span>
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-slate-400">{worker.site || copy.siteUnknown}</span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                          worker.statusTag ? PULSE_STYLES[worker.statusTag] : "bg-slate-100 text-slate-500",
                        )}
                      >
                        {pulseLabel(worker.statusTag, copy)}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className={cn(CARD, "flex min-h-0 min-w-0 flex-col")}>
        {selected ? (
          <>
            <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-slate-900">{selected.name}</h2>
                <p className="truncate text-xs text-slate-400">{selected.site}</p>
              </div>
              <span className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
                {languageTag(selected)}
              </span>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">{copy.liveEmpty}</p>
              ) : (
                messages.map((message) => {
                  const fromWorker = message.sender_role === "worker"
                  const messageLang = message.original_lang.toUpperCase()
                  return (
                    <article
                      key={message.id}
                      className={cn(
                        "max-w-[88%] rounded-xl border p-3",
                        fromWorker
                          ? "border-slate-200 bg-slate-50"
                          : "ml-auto border-slate-900/10 bg-white",
                      )}
                    >
                      {message.status_tag ? (
                        <p
                          className={cn(
                            "mb-1 text-xs font-semibold",
                            message.status_tag === "issue" ? "text-amber-700"
                              : message.status_tag === "done" ? "text-emerald-700"
                                : "text-sky-700",
                          )}
                        >
                          {pulseLabel(message.status_tag as Pulse, copy)}
                        </p>
                      ) : null}
                      <p className="whitespace-pre-wrap text-sm font-medium text-slate-900">
                        {fromWorker
                          ? message.translated_text_de || copy.liveTranslationFallback
                          : message.original_text}
                      </p>
                      {fromWorker && message.original_lang !== "de" ? (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                            {messageLang}
                          </span>
                          <button
                            type="button"
                            className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-700 hover:underline"
                            onClick={() => onToggleOriginal(message.id)}
                          >
                            {originalVisible[message.id] ? copy.liveHideOriginal : copy.liveShowOriginal}
                          </button>
                        </div>
                      ) : null}
                      {fromWorker && originalVisible[message.id] ? (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-slate-400">
                          {copy.liveOriginal}: {message.original_text}
                        </p>
                      ) : null}
                      <p className="mt-2 text-[10px] text-slate-400">
                        {fromWorker ? copy.liveWorkerLabel : copy.liveManagerLabel}
                        {" · "}
                        {new Date(message.created_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </article>
                  )
                })
              )}
            </div>

            <form
              onSubmit={(event) => {
                if (templateKey) {
                  if (templatePreview?.ok) onSendReply(event, { templateKey, variables: templateValues })
                  else event.preventDefault()
                  return
                }
                onSendReply(event)
              }}
              className="flex items-end gap-2 border-t border-slate-100 p-3"
            >
              <div className="min-w-0 flex-1">
                <label className="sr-only" htmlFor="live-ops-template">{copy.liveTemplateLabel}</label>
                <select
                  id="live-ops-template"
                  value={templateKey}
                  onChange={(event) => {
                    const nextKey = event.target.value as BuiltinTemplateKey | ""
                    setTemplateKey(nextKey)
                    setTemplateValues({
                      name: selected.name,
                      site: selected.site,
                      date: "",
                      time: "",
                      contact_person: "",
                    })
                  }}
                  className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-slate-300"
                >
                  <option value="">{copy.liveTemplateNone}</option>
                  {BUILTIN_TEMPLATES.map((item) => (
                    <option key={item.key} value={item.key}>{item.title[locale === "bg" ? "bg" : "de"]}</option>
                  ))}
                </select>
                {template ? (
                  <div className="mb-2 space-y-2">
                    <div className="grid gap-2 sm:grid-cols-2">
                      {templateFields.map((field) => {
                        const label = field === "contact_person" ? copy.liveTemplateContactPerson
                          : field === "name" ? copy.liveTemplateName
                            : field === "site" ? copy.liveTemplateSite
                              : field === "date" ? copy.liveTemplateDate
                                : copy.liveTemplateTime
                        return (
                          <label key={field} className="grid gap-1 text-xs text-slate-600">
                            {label}
                            <input
                              value={templateValues[field]}
                              maxLength={100}
                              onChange={(event) => setTemplateValues((current) => ({ ...current, [field]: event.target.value }))}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-300"
                            />
                          </label>
                        )
                      })}
                    </div>
                    <div aria-live="polite" className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">
                      <p className="mb-1 font-medium">{copy.liveTemplatePreview}</p>
                      {templatePreview?.ok ? templatePreview.text : copy.liveTemplateFill}
                    </div>
                  </div>
                ) : null}
                <label className="sr-only" htmlFor="live-ops-reply">{copy.liveReply}</label>
                <textarea
                  id="live-ops-reply"
                  value={reply}
                  onChange={(event) => onReplyChange(event.target.value)}
                  maxLength={2000}
                  rows={2}
                  placeholder={copy.liveReply}
                  className="min-h-11 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-slate-300"
                />
              </div>
              <span
                className="mb-1 shrink-0 rounded border border-slate-200 px-1.5 py-1 font-mono text-[10px] text-slate-500"
                title={`DE → ${replyTargetLang}`}
              >
                DE → {replyTargetLang}
              </span>
              <Button
                type="submit"
                size="icon"
                aria-label={copy.liveSend}
                disabled={replyPending || (template ? !templatePreview?.ok : !reply.trim())}
                className="size-9 shrink-0 bg-[#111827] text-white hover:bg-[#1f2937]"
              >
                <Send className="size-4" aria-hidden="true" />
              </Button>
            </form>
          </>
        ) : (
          <p className="m-auto p-6 text-center text-sm text-slate-400">{copy.liveSelectWorker}</p>
        )}
      </section>
    </div>
  )
}
