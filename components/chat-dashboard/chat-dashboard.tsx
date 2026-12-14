"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { Camera, Loader2, Paperclip, SendHorizontal } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-context"
import { cn } from "@/lib/utils"
import {
  CHAT_ACCEPT,
  type ChatAnswer,
  type ChatFallbackReason,
  type ChatMissingField,
  type ChatPollResponse,
  type ChatTurnResponse,
} from "@/lib/horizon/chat-dashboard/contract"

/**
 * The chat-first consumer dashboard: one window, a message list, a composer and
 * an attach button. Upload or scan a document, get an explanation with exactly
 * three next steps, answer a short inline prompt only when data is missing.
 *
 * Files are stored server-side under the client's account; there is no file
 * management UI here on purpose. Authorization stays in the API route.
 */

type ChatItem =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; kind: "text"; text: string }
  | { id: string; role: "assistant"; kind: "pending"; text: string }
  | { id: string; role: "assistant"; kind: "answer"; answer: ChatAnswer }
  | { id: string; role: "assistant"; kind: "missing"; fields: ChatMissingField[]; done: boolean }
  | { id: string; role: "assistant"; kind: "approval"; runId: string; done: boolean }

const POLL_INTERVAL_MS = 4000
const MAX_POLLS = 45

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()))

export function ChatDashboard({ firstName }: { firstName?: string | null }) {
  const { locale, t } = useLanguage()
  const copy = t.chatDashboard
  const name = typeof firstName === "string" && firstName.trim() ? firstName.trim() : null
  const [items, setItems] = useState<ChatItem[]>(() => [
    { id: "greeting", role: "assistant", kind: "text", text: name ? copy.greetingNamed.replace("{name}", name) : copy.greeting },
  ])
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [caseId, setCaseId] = useState<string | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const scanRef = useRef<HTMLInputElement>(null)
  const alive = useRef(true)

  useEffect(() => () => { alive.current = false }, [])
  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "end", behavior: "smooth" })
  }, [items])

  const push = useCallback((item: ChatItem) => setItems((current) => [...current, item]), [])
  const replace = useCallback((id: string, item: ChatItem | null) => {
    setItems((current) => (item ? current.map((entry) => (entry.id === id ? item : entry)) : current.filter((entry) => entry.id !== id)))
  }, [])

  const errorText = useCallback((code: unknown) => {
    const errors = copy.errors as Record<string, string>
    return typeof code === "string" && errors[code] ? errors[code] : copy.errors.generic
  }, [copy])

  const fallbackText = useCallback((reason: ChatFallbackReason) => (copy.fallback as Record<string, string>)[reason] ?? copy.fallback.NO_ANSWER, [copy])

  const poll = useCallback(async (runId: string, pendingId: string) => {
    for (let attempt = 0; attempt < MAX_POLLS && alive.current; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
      let body: ChatPollResponse | null = null
      try {
        const response = await fetch(`/api/dashboard/chat?runId=${encodeURIComponent(runId)}&locale=${locale}`, { cache: "no-store" })
        body = response.ok ? ((await response.json()) as ChatPollResponse) : null
      } catch {
        body = null
      }
      if (!body || body.status === "processing") continue
      if (body.status === "answered") return replace(pendingId, { id: pendingId, role: "assistant", kind: "answer", answer: body.answer })
      if (body.status === "awaiting_approval") return replace(pendingId, { id: pendingId, role: "assistant", kind: "approval", runId, done: false })
      if (body.status === "fallback") return replace(pendingId, { id: pendingId, role: "assistant", kind: "text", text: fallbackText(body.reason) })
      return replace(pendingId, { id: pendingId, role: "assistant", kind: "text", text: copy.failed })
    }
    if (alive.current) replace(pendingId, { id: pendingId, role: "assistant", kind: "text", text: copy.slow })
  }, [copy, fallbackText, locale, replace])

  const send = useCallback(async (input: { file?: File; text?: string; fields?: Record<string, string> }) => {
    if (busy) return
    setBusy(true)
    const form = new FormData()
    form.set("locale", locale)
    if (caseId) form.set("caseId", caseId)
    if (input.file) form.set("file", input.file)
    if (input.text) form.set("message", input.text)
    if (input.fields) form.set("fields", JSON.stringify(input.fields))

    const pendingId = newId()
    push({ id: pendingId, role: "assistant", kind: "pending", text: input.file ? copy.uploading : copy.thinking })
    try {
      const response = await fetch("/api/dashboard/chat", { method: "POST", body: form })
      const body = (await response.json().catch(() => null)) as (ChatTurnResponse & { code?: string }) | null
      if (!response.ok && response.status !== 202) {
        replace(pendingId, { id: pendingId, role: "assistant", kind: "text", text: errorText(body?.code) })
        return
      }
      if (!body) throw new Error("empty")
      if (body.caseId) setCaseId(body.caseId)
      if (body.status === "missing_fields") {
        replace(pendingId, { id: pendingId, role: "assistant", kind: "missing", fields: body.fields, done: false })
      } else if (body.status === "fallback") {
        replace(pendingId, { id: pendingId, role: "assistant", kind: "text", text: fallbackText(body.reason) })
      } else {
        replace(pendingId, { id: pendingId, role: "assistant", kind: "pending", text: copy.thinking })
        void poll(body.runId, pendingId)
      }
    } catch {
      replace(pendingId, { id: pendingId, role: "assistant", kind: "text", text: copy.errors.generic })
    } finally {
      setBusy(false)
    }
  }, [busy, caseId, copy, errorText, fallbackText, locale, poll, push, replace])

  const onFile = (file: File | undefined) => {
    if (!file) return
    push({ id: newId(), role: "user", text: copy.attached.replace("{name}", file.name) })
    void send({ file })
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const text = message.trim()
    if (!text) return
    push({ id: newId(), role: "user", text })
    setMessage("")
    void send({ text })
  }

  const decide = async (item: Extract<ChatItem, { kind: "approval" }>, decision: "approve" | "reject") => {
    replace(item.id, { ...item, done: true })
    const response = await fetch(`/api/horizon/agent-runs/${item.runId}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    }).catch(() => null)
    if (!response?.ok) return push({ id: newId(), role: "assistant", kind: "text", text: copy.failed })
    if (decision === "reject") return push({ id: newId(), role: "assistant", kind: "text", text: copy.rejected })
    const pendingId = newId()
    push({ id: pendingId, role: "assistant", kind: "pending", text: copy.approved })
    void poll(item.runId, pendingId)
  }

  return (
    <section
      aria-label={copy.title}
      className="mx-auto flex h-[calc(100dvh-7rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[var(--radius)] border border-[color:var(--glass-border)] bg-[color:var(--glass)] text-[color:var(--text)] backdrop-blur-[20px]"
    >
      <header className="border-b border-[color:var(--glass-border)] px-4 py-3">
        <h1 className="text-sm font-semibold">{copy.title}</h1>
        <p className="text-xs text-[color:var(--text-muted)]">{copy.subtitle}</p>
      </header>

      <ol ref={listRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-4">
        {items.map((item) => (
          <li key={item.id} className={cn("flex", item.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                item.role === "user" ? "bg-[color:var(--accent)] text-white" : "bg-white/70 text-[color:var(--text)]",
              )}
            >
              <span className="sr-only">{item.role === "user" ? copy.you : copy.assistant}: </span>
              {item.role === "user" || item.kind === "text" ? <p className="whitespace-pre-wrap">{item.text}</p> : null}
              {item.role === "assistant" && item.kind === "pending" ? (
                <p className="flex items-center gap-2 text-[color:var(--text-muted)]">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {item.text}
                </p>
              ) : null}
              {item.role === "assistant" && item.kind === "answer" ? <AnswerBubble answer={item.answer} heading={copy.nextSteps} /> : null}
              {item.role === "assistant" && item.kind === "missing" ? (
                <MissingFieldsForm
                  fields={item.fields}
                  done={item.done}
                  title={copy.missingTitle}
                  submit={copy.missingSubmit}
                  labels={copy.fields as Record<string, string>}
                  onSubmit={(fields) => {
                    replace(item.id, { ...item, done: true })
                    void send({ fields })
                  }}
                />
              ) : null}
              {item.role === "assistant" && item.kind === "approval" ? (
                <div className="space-y-2">
                  <p>{copy.awaitingApproval}</p>
                  {!item.done ? (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void decide(item, "approve")} className="rounded-full bg-[color:var(--accent)] px-3 py-1.5 text-xs font-semibold text-white">
                        {copy.approve}
                      </button>
                      <button type="button" onClick={() => void decide(item, "reject")} className="rounded-full border border-[color:var(--glass-border)] px-3 py-1.5 text-xs font-semibold">
                        {copy.reject}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-[color:var(--glass-border)] p-2 sm:p-3">
        <input ref={fileRef} type="file" accept={CHAT_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => { onFile(event.target.files?.[0]); event.target.value = "" }} />
        <input ref={scanRef} type="file" accept="image/*,application/pdf" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => { onFile(event.target.files?.[0]); event.target.value = "" }} />
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} aria-label={copy.attach} title={copy.attach} className="grid size-11 shrink-0 place-items-center rounded-full text-[color:var(--text-muted)] hover:bg-white/60 disabled:opacity-50">
          <Paperclip className="size-5" aria-hidden="true" />
        </button>
        <button type="button" disabled={busy} onClick={() => scanRef.current?.click()} aria-label={copy.scan} title={copy.scan} className="grid size-11 shrink-0 place-items-center rounded-full text-[color:var(--text-muted)] hover:bg-white/60 disabled:opacity-50 sm:hidden">
          <Camera className="size-5" aria-hidden="true" />
        </button>
        <label className="sr-only" htmlFor="chat-dashboard-message">{copy.placeholder}</label>
        <textarea
          id="chat-dashboard-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              event.currentTarget.form?.requestSubmit()
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder={copy.placeholder}
          className="max-h-40 min-h-11 flex-1 resize-none rounded-2xl border border-[color:var(--glass-border)] bg-white/60 px-4 py-2.5 text-sm outline-none placeholder:text-[color:var(--text-muted)] focus-visible:ring-2 focus-visible:ring-[color:var(--accent-soft)]"
        />
        <button type="submit" disabled={busy || !message.trim()} aria-label={copy.send} title={copy.send} className="grid size-11 shrink-0 place-items-center rounded-full bg-[color:var(--accent)] text-white disabled:opacity-50">
          <SendHorizontal className="size-5" aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}

function AnswerBubble({ answer, heading }: { answer: ChatAnswer; heading: string }) {
  return (
    <div className="space-y-2">
      {answer.explanation ? <p>{answer.explanation}</p> : null}
      <p className="text-xs font-semibold tracking-[0.08em] text-[color:var(--text-muted)] uppercase">{heading}</p>
      <ol className="list-decimal space-y-1 pl-5">
        {answer.nextSteps.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
    </div>
  )
}

function MissingFieldsForm({
  fields,
  done,
  title,
  submit,
  labels,
  onSubmit,
}: {
  fields: ChatMissingField[]
  done: boolean
  title: string
  submit: string
  labels: Record<string, string>
  onSubmit: (values: Record<string, string>) => void
}) {
  const [values, setValues] = useState<Record<string, string>>({})
  const complete = fields.every((field) => values[field.key]?.trim())
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (complete && !done) onSubmit(values)
      }}
    >
      <p>{title}</p>
      {fields.map((field) => (
        <label key={field.key} className="block space-y-1">
          <span className="text-xs text-[color:var(--text-muted)]">{labels[field.key] ?? field.key}</span>
          <input
            disabled={done}
            value={values[field.key] ?? ""}
            onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
            maxLength={200}
            className="h-10 w-full rounded-xl border border-[color:var(--glass-border)] bg-white/80 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent-soft)]"
          />
        </label>
      ))}
      {!done ? (
        <button type="submit" disabled={!complete} className="rounded-full bg-[color:var(--accent)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
          {submit}
        </button>
      ) : null}
    </form>
  )
}
