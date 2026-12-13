"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Check, FileUp, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { renderChecklist, type ChecklistItemState } from "@/lib/welcome-desk/checklist"
import { workerCopy, statusLabel } from "@/lib/welcome-desk/pilot-copy"
import { workerDisclosure } from "@/lib/welcome-desk/scope-guard"
import type { WorkerLanguage } from "@/lib/welcome-desk/checklist"

const PILL_STYLES = {
  done: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  in_progress: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  todo: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  blocked: "bg-red-500/15 text-red-700 dark:text-red-400",
  not_applicable: "bg-muted text-muted-foreground",
} as const

type CardState = { pending: boolean; failed: boolean; message: string | null }
type LivePulse = "on_site" | "issue" | "done"
type SiteMessage = {
  id: string
  sender_role: "manager" | "worker"
  status_tag: LivePulse | null
  original_text: string
  original_lang: WorkerLanguage
  translated_text_de: string
  translated_text_worker: string
  created_at: string
}

const IDLE_CARD: CardState = { pending: false, failed: false, message: null }
const CHAT_POLL_MS = 10_000

function guidanceLang(language: WorkerLanguage): string {
  if (language === "bg") return "BG"
  if (language === "ro") return "RO"
  return "EN"
}

/**
 * The worker's mobile view: one card per step, each card takes its document.
 * No step picker, no paragraphs — a card is a label, its papers and one button.
 */
export function WorkerJoin({
  token,
  language,
  items,
  art9OnFile,
  view,
}: {
  token: string
  language: WorkerLanguage
  items: ChecklistItemState[]
  art9OnFile: boolean
  /** Fixed by the worker app's bottom navigation; without it the card keeps its own tab switch. */
  view?: "documents" | "chat"
}) {
  const copy = workerCopy[language]
  const steps = renderChecklist(items, language)
  const [art9, setArt9] = useState(art9OnFile)
  const [cards, setCards] = useState<Record<string, CardState>>({})
  const [tab, setTab] = useState<"documents" | "chat">(view ?? "documents")
  const [messages, setMessages] = useState<SiteMessage[]>([])
  // The draft survives a tab switch (the worker app remounts this component per
  // tab). Kept in sessionStorage only, keyed by a prefix of the token.
  const draftKey = `wd-chat-draft:${token.slice(0, 8)}`
  const [chatText, setChatTextState] = useState("")
  const setChatText = useCallback((value: string) => {
    setChatTextState(value)
    try {
      if (value) window.sessionStorage.setItem(draftKey, value)
      else window.sessionStorage.removeItem(draftKey)
    } catch {
      // Storage unavailable (private mode): the draft simply is not kept.
    }
  }, [draftKey])
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(draftKey)
      if (saved) setChatTextState(saved)
    } catch {
      // Storage unavailable: start with an empty draft.
    }
  }, [draftKey])
  const [chatPending, setChatPending] = useState(false)
  const [pulsePending, setPulsePending] = useState<LivePulse | null>(null)
  const [chatError, setChatError] = useState<string | null>(null)
  const [guidance, setGuidance] = useState<string | null>(null)

  const loadMessages = useCallback(async () => {
    try {
      const response = await fetch("/api/horizon/welcome-desk/messages", { cache: "no-store", headers: { "x-welcome-desk-invite": token } })
      if (!response.ok) {
        setChatError(copy.connectionFailed)
        return
      }
      const body = await response.json() as { messages?: SiteMessage[] }
      setMessages(body.messages ?? [])
      setChatError(null)
    } catch {
      setChatError(copy.connectionFailed)
    }
  }, [copy.connectionFailed, token])

  useEffect(() => {
    if (tab !== "chat") return
    // Poll every 10 s (60 reads per 10 min, well under the 180 read limit) and
    // not at all while the tab is hidden; refresh once when it becomes visible.
    void loadMessages()
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadMessages()
    }, CHAT_POLL_MS)
    const onVisible = () => { if (document.visibilityState === "visible") void loadMessages() }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [loadMessages, tab])

  useEffect(() => {
    let active = true
    void fetch(`/api/horizon/welcome-desk/guidance?lang=${encodeURIComponent(guidanceLang(language))}`, { cache: "no-store" })
      .then(async (response) => (response.ok ? ((await response.json()) as { guidance?: string }) : null))
      .then((body) => { if (active && body?.guidance) setGuidance(body.guidance) })
      .catch(() => { /* fallback: German notice remains available in copy */ })
    return () => { active = false }
  }, [language])

  async function sendMessage(text: string, statusTag: LivePulse | null) {
    setChatError(null)
    const response = await fetch("/api/horizon/welcome-desk/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, text, statusTag }),
    }).catch(() => null)
    if (!response?.ok) {
      setChatError(copy.messageFailed)
      return false
    }
    await loadMessages()
    return true
  }

  async function sendPulse(status: LivePulse) {
    setPulsePending(status)
    const sent = await sendMessage("", status)
    setPulsePending(null)
    if (sent) setChatError(null)
  }

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = chatText.trim()
    if (!text || chatPending) return
    setChatPending(true)
    const sent = await sendMessage(text, null)
    if (sent) setChatText("")
    setChatPending(false)
  }

  async function submit(key: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const needsArt9 = key === "krankenkasse"
    if (needsArt9 && !art9) {
      setCards((current) => ({ ...current, [key]: { pending: false, failed: true, message: copy.art9Needed } }))
      return
    }
    const data = new FormData(event.currentTarget)
    data.set("step", key)
    if (art9) data.set("consent", "yes")
    setCards((current) => ({ ...current, [key]: { pending: true, failed: false, message: null } }))
    const response = await fetch(`/api/horizon/welcome-desk/invite/${token}/documents`, { method: "POST", body: data })
    if (response.status === 409) {
      setCards((current) => ({ ...current, [key]: { pending: false, failed: true, message: copy.art9Needed } }))
      return
    }
    if (!response.ok) {
      setCards((current) => ({ ...current, [key]: { pending: false, failed: true, message: copy.missing } }))
      return
    }
    setCards((current) => ({ ...current, [key]: { pending: false, failed: false, message: copy.saved } }))
  }

  return (
    <div className="space-y-3">
      {view ? null : (
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        <button
          type="button"
          onClick={() => setTab("documents")}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-medium transition-colors",
            tab === "documents" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
          )}
        >
          {copy.documentsTab}
        </button>
        <button
          type="button"
          onClick={() => setTab("chat")}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-medium transition-colors",
            tab === "chat" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
          )}
        >
          {copy.siteChatTab}
        </button>
      </div>
      )}
      {tab === "documents" && guidance ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 whitespace-pre-wrap">
          {guidance}
        </p>
      ) : null}

      {tab === "documents" ? steps.map((entry) => {
        const state = cards[entry.key] ?? IDLE_CARD
        return (
          <section key={entry.key} className="paper p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">{entry.label}</h2>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                  PILL_STYLES[entry.status],
                )}
              >
                {statusLabel[language][entry.status]}
              </span>
            </div>

            {entry.referralOnly ? (
              <p className="mt-3 text-sm text-muted-foreground">{copy.referralNote}</p>
            ) : (
              <form className="mt-3 space-y-3" onSubmit={(event) => void submit(entry.key, event)}>
                {entry.documents.length > 0 ? (
                  <ul className="flex flex-wrap gap-1">
                    {entry.documents.map((document) => (
                      <li
                        key={document}
                        className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {document}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                  <FileUp className="size-4" aria-hidden="true" />
                  <span>{copy.chooseFile}</span>
                  <input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required className="sr-only" />
                </label>

                {entry.key === "krankenkasse" ? (
                  <label className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                    <input type="checkbox" checked={art9} onChange={(event) => setArt9(event.target.checked)} className="mt-0.5" />
                    <span>{copy.art9}</span>
                  </label>
                ) : null}

                <Button type="submit" size="sm" disabled={state.pending} className="w-full">
                  {state.pending ? copy.sending : copy.send}
                </Button>
                {state.message ? (
                  <p
                    role={state.failed ? "alert" : "status"}
                    className={cn("flex items-center gap-1 text-xs", state.failed ? "text-destructive" : "text-primary")}
                  >
                    {!state.failed ? <Check className="size-3.5" aria-hidden="true" /> : null}
                    {state.message}
                  </p>
                ) : null}
              </form>
            )}
          </section>
        )
      }) : (
        <section className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {([
              ["on_site", copy.pulseOnSite, "bg-emerald-600 text-white hover:bg-emerald-700"],
              ["issue", copy.pulseIssue, "bg-amber-500 text-black hover:bg-amber-600"],
              ["done", copy.pulseDone, "bg-primary text-primary-foreground hover:bg-primary/90"],
            ] as const).map(([status, label, style]) => (
              <Button
                key={status}
                type="button"
                size="sm"
                className={cn("min-h-12 whitespace-normal px-2 text-xs", style)}
                disabled={pulsePending !== null || chatPending}
                onClick={() => void sendPulse(status)}
              >
                {pulsePending === status ? "…" : label}
              </Button>
            ))}
          </div>

          <div className="min-h-64 space-y-3 rounded-lg border border-border p-3">
            {messages.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">{copy.chatEmpty}</p>
            ) : messages.map((message) => (
              <article
                key={message.id}
                className={cn(
                  "max-w-[90%] rounded-lg p-3 text-sm",
                  message.sender_role === "worker" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted",
                )}
              >
                {message.status_tag ? (
                  <p className="font-semibold">
                    {message.status_tag === "on_site" ? copy.pulseOnSite : message.status_tag === "issue" ? copy.pulseIssue : copy.pulseDone}
                  </p>
                ) : (
                  <p className="whitespace-pre-wrap">{message.translated_text_worker || message.original_text}</p>
                )}
                <p className="mt-1 text-[10px] opacity-70">
                  {message.sender_role === "worker" ? copy.youLabel : copy.managerLabel}
                  {" · "}
                  {new Date(message.created_at).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" })}
                </p>
              </article>
            ))}
          </div>

          {chatError ? <p role="alert" className="text-sm text-destructive">{chatError}</p> : null}
          <form onSubmit={(event) => void submitMessage(event)} className="flex items-end gap-2">
            <label className="sr-only" htmlFor="welcome-desk-chat-message">{copy.messagePlaceholder}</label>
            <textarea
              id="welcome-desk-chat-message"
              value={chatText}
              onChange={(event) => setChatText(event.target.value)}
              maxLength={2000}
              rows={2}
              placeholder={copy.messagePlaceholder}
              className="min-h-11 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            <Button type="submit" size="icon" aria-label={copy.sendMessage} disabled={chatPending || !chatText.trim()}>
              <Send className="size-4" aria-hidden="true" />
            </Button>
          </form>
        </section>
      )}

      {tab === "documents" ? (
        <p className="px-1 pt-2 text-[11px] leading-4 text-muted-foreground">{workerDisclosure(language)}</p>
      ) : null}
    </div>
  )
}
