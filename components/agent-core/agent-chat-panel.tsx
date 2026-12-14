"use client"

import { useCallback, useId, useRef, useState, type FormEvent } from "react"
import { Bot, Send, UserRound, Users } from "lucide-react"
import { agentChatCopy } from "@/lib/agent-core/copy"
import type { AgentLocale } from "@/lib/agent-core/types"
import styles from "../control-tower/control-tower.module.css"

/**
 * Client chat of the HORIZON AI Agent Core, shown as a section of the Control Tower glass panel.
 * It talks only to POST /api/horizon/agent/chat. A state-changing proposal (sandbox provider
 * switch) is shown with explicit Confirm / Reject buttons; nothing happens without a click.
 */

type ChatMessage = { id: string; role: "user" | "assistant"; text: string }
type Pending = { requestId: string; tariffId: string | null }
type ChatError = "error" | "rateLimited" | "notConfigured" | "budgetExhausted"
type ApiAnswer = {
  code?: string
  conversationId?: string
  reply?: string
  handedOff?: boolean
  persistence?: "database" | "memory"
  pendingActions?: Pending[]
  reference?: string | null
  status?: string
  conversationUsage?: { promptTokens: number; completionTokens: number; costEur: number }
}

function errorFor(status: number, code: string | undefined): ChatError {
  if (status === 429) return "rateLimited"
  if (code === "AGENT_BUDGET_EXHAUSTED") return "budgetExhausted"
  if (code === "AGENT_LLM_NOT_CONFIGURED" || code === "AGENT_CORE_DISABLED") return "notConfigured"
  return "error"
}

export function AgentChatPanel({ locale, initialMessages = [] }: { locale: AgentLocale; initialMessages?: ChatMessage[] }) {
  const copy = agentChatCopy[locale]
  const inputId = useId()
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<ChatError | null>(null)
  const [lastText, setLastText] = useState<string | null>(null)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [handedOff, setHandedOff] = useState(false)
  const [pending, setPending] = useState<Pending[]>([])
  const [memoryOnly, setMemoryOnly] = useState(false)
  const [usage, setUsage] = useState<{ tokens: number; eur: number } | null>(null)
  const counter = useRef(0)

  const push = useCallback((role: ChatMessage["role"], text: string) => {
    counter.current += 1
    setMessages((list) => [...list, { id: `m${counter.current}`, role, text }])
  }, [])

  const call = useCallback(async (body: Record<string, unknown>): Promise<{ status: number; data: ApiAnswer }> => {
    const response = await fetch("/api/horizon/agent/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale, conversationId, ...body }),
    })
    const data = (await response.json().catch(() => ({}))) as ApiAnswer
    if (data.conversationId) setConversationId(data.conversationId)
    if (data.handedOff) setHandedOff(true)
    if (data.persistence) setMemoryOnly(data.persistence === "memory")
    if (data.conversationUsage) setUsage({ tokens: data.conversationUsage.promptTokens + data.conversationUsage.completionTokens, eur: data.conversationUsage.costEur })
    return { status: response.status, data }
  }, [conversationId, locale])

  const send = useCallback(async (text: string) => {
    setSending(true)
    setError(null)
    setLastText(text)
    try {
      const { status, data } = await call({ action: "send", message: text })
      if (status !== 200 || typeof data.reply !== "string") {
        setError(errorFor(status, data.code))
        return
      }
      push("assistant", data.reply)
      if (data.pendingActions?.length) setPending((list) => [...list, ...data.pendingActions!])
      setLastText(null)
    } catch {
      setError("error")
    } finally {
      setSending(false)
    }
  }, [call, push])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending || handedOff) return
    push("user", text)
    setDraft("")
    await send(text)
  }

  async function decide(item: Pending, decision: "confirm" | "reject") {
    setSending(true)
    setError(null)
    try {
      const { status, data } = await call({ action: decision, requestId: item.requestId })
      if (status !== 200) {
        setError(errorFor(status, data.code))
        return
      }
      setPending((list) => list.filter((entry) => entry.requestId !== item.requestId))
      push("assistant", data.status === "submitted_sandbox" && data.reference ? copy.confirmed(data.reference) : copy.rejected)
    } catch {
      setError("error")
    } finally {
      setSending(false)
    }
  }

  async function requestHuman() {
    if (!conversationId || handedOff) return
    setSending(true)
    try {
      const { status } = await call({ action: "handoff" })
      if (status === 200) {
        setHandedOff(true)
        push("assistant", copy.handoffReply)
      } else setError("error")
    } catch {
      setError("error")
    } finally {
      setSending(false)
    }
  }

  return (
    <section aria-labelledby="ct-agent-chat" className={`${styles.card} flex flex-col gap-4 p-4 sm:p-5`} data-tone="blue">
      <div className="flex items-center gap-3">
        <span className={styles.iconBox} aria-hidden="true"><Bot className="size-5" strokeWidth={1.75} /></span>
        <div className="min-w-0">
          <h2 id="ct-agent-chat" className="text-base font-bold tracking-tight">{copy.heading}</h2>
          <p className={`text-sm leading-5 ${styles.muted}`}>{copy.intro}</p>
        </div>
      </div>
      <p className={`text-xs leading-5 ${styles.muted}`}>{copy.privacyNote}</p>

      <ol role="log" aria-live="polite" aria-label={copy.heading} className="flex max-h-[45vh] flex-col gap-2 overflow-y-auto">
        {messages.length === 0 ? <li className={`text-sm ${styles.muted}`}>{copy.empty}</li> : null}
        {messages.map((message) => (
          <li key={message.id} className={`${styles.row} flex gap-3 p-3 text-sm`} data-role={message.role}>
            {message.role === "user"
              ? <UserRound className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              : <Bot className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
            <span className="min-w-0">
              <span className="sr-only">{message.role === "user" ? copy.you : copy.assistant}: </span>
              <span className="whitespace-pre-wrap break-words">{message.text}</span>
            </span>
          </li>
        ))}
      </ol>

      {sending ? <p role="status" className={`text-sm ${styles.muted}`}>{copy.sending}</p> : null}

      {pending.map((item) => (
        <div key={item.requestId} role="group" aria-labelledby={`confirm-${item.requestId}`} className={`${styles.urgent} flex flex-col gap-3 p-3`}>
          <p id={`confirm-${item.requestId}`} className="text-sm">
            <strong className="block">{copy.confirmTitle}</strong>
            {copy.confirmText(item.tariffId ?? "")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={styles.btn} disabled={sending} onClick={() => decide(item, "confirm")}>{copy.confirm}</button>
            <button type="button" className={styles.btnGhost} disabled={sending} onClick={() => decide(item, "reject")}>{copy.reject}</button>
          </div>
        </div>
      ))}

      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
          <span>{copy[error]}</span>
          {error === "error" && lastText ? (
            <button type="button" className={styles.btnGhost} disabled={sending} onClick={() => send(lastText)}>{copy.retry}</button>
          ) : null}
        </div>
      ) : null}

      {handedOff ? (
        <div role="status" className={`${styles.row} flex items-start gap-3 p-3 text-sm`} data-state="handed-off">
          <Users className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span><strong className="block">{copy.handedOffTitle}</strong>{copy.handedOffText}</span>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-2">
          <label htmlFor={inputId} className="text-sm font-semibold">{copy.inputLabel}</label>
          <textarea
            id={inputId}
            value={draft}
            maxLength={2000}
            rows={2}
            placeholder={copy.inputPlaceholder}
            onChange={(event) => setDraft(event.target.value)}
            className={`${styles.row} min-h-11 w-full resize-y p-3 text-sm`}
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={styles.btn} disabled={sending || !draft.trim()}>
              <Send className="size-4" aria-hidden="true" />
              {sending ? copy.sending : copy.send}
            </button>
            <button type="button" className={styles.btnGhost} disabled={sending || !conversationId} onClick={requestHuman}>{copy.handoffButton}</button>
          </div>
        </form>
      )}

      {memoryOnly ? <p className={`text-xs ${styles.muted}`}>{copy.memoryNote}</p> : null}
      {usage ? <p className={`text-xs ${styles.muted}`}>{copy.usageLabel(usage.tokens, usage.eur.toFixed(4))}</p> : null}
    </section>
  )
}
