"use client"

import { useEffect, useRef, useState } from "react"
import { AiDisclosure } from "@/components/ai/ai-disclosure"
import { AiOutputActions } from "@/components/ai/ai-output-actions"
import { assistantStatusText } from "@/lib/horizon/ai/assistant-status-copy"
import { capabilitiesForModule } from "@/lib/horizon/ai/module-rails"
import { decideAssistantAttempt, decideTransportFailure, delay } from "@/lib/horizon/ai-connect/provider-resilience"
import { workerDisclosure } from "@/lib/welcome-desk/scope-guard"

type Turn = { role: "user" | "assistant"; content: string }

const capabilityCopy: Record<string, { bg: string; de: string }> = {
  explain: { bg: "обяснява", de: "erklärt" },
  translate: { bg: "превежда", de: "übersetzt" },
  summarize: { bg: "обобщава", de: "fasst zusammen" },
  ask_missing_questions: { bg: "пита за липсващи данни", de: "fragt nach fehlenden Angaben" },
  draft: { bg: "подготвя чернова", de: "entwirft einen Text" },
  extract_assist: { bg: "помага при извличане", de: "hilft beim Auslesen" },
}

/**
 * P7 case assistant panel.
 *
 * Answers inside the current case and only explains/summarizes. It shows the
 * user which capabilities are active, so the surface never implies the
 * assistant can approve, send or decide something on their behalf: those are
 * separate steps the user performs explicitly.
 */
export function CaseAssistantPanel({ caseId, module, locale }: { caseId: string; module: string; locale: string }) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState("")
  const [phase, setPhase] = useState<"idle" | "pending" | "warming">("idle")
  const [error, setError] = useState<string | null>(null)
  const [disclosure, setDisclosure] = useState<string | null>(null)
  const alive = useRef(true)
  const stopRef = useRef<AbortController | null>(null)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stopRef.current?.abort()
    }
  }, [])

  const de = locale === "de"
  const capabilities = capabilitiesForModule(module)
  const status = assistantStatusText(locale)

  const copy = de
    ? {
        title: "Assistent zu diesem Vorgang",
        hint: "Der Assistent erklärt und fasst zusammen. Er gibt nichts frei, versendet nichts und entscheidet nichts.",
        capabilities: "Aktiv",
        placeholder: "Frage zu diesem Vorgang …",
        send: "Fragen",
        pending: "Antwortet …",
        empty: "Bitte eine Frage eingeben.",
        failed: "Keine Antwort erhalten. Bitte erneut versuchen.",
        warming: status.warming,
        warmingButton: status.warmingButton,
        warmingGiveUp: status.warmingGiveUp,
        unauthorized: "Die Unterstützung ist gerade nicht erreichbar. Bitte versuche es in einem Moment noch einmal.",
        notProvisioned: "Die Auswertung ist vorübergehend nicht verfügbar. Du kannst den Vorgang manuell fortsetzen.",
      }
    : {
        title: "Асистент по този случай",
        hint: "Асистентът обяснява и обобщава. Не одобрява, не изпраща и не решава вместо теб.",
        capabilities: "Активни",
        placeholder: "Въпрос по този случай …",
        send: "Питай",
        pending: "Отговаря …",
        empty: "Моля, въведи въпрос.",
        failed: "Няма отговор. Опитай отново.",
        warming: status.warming,
        warmingButton: status.warmingButton,
        warmingGiveUp: status.warmingGiveUp,
        unauthorized: "Връзката с помощта не е налична в момента. Опитай отново след малко.",
        notProvisioned: "Анализът временно не е наличен. Можеш да продължиш ръчно.",
      }

  async function submit() {
    const question = input.trim()
    if (!question) {
      setError(copy.empty)
      return
    }
    setError(null)
    setDisclosure(null)
    const history: Turn[] = [...turns, { role: "user", content: question }]
    setTurns(history)
    setInput("")
    setPhase("pending")
    const started = Date.now()
    let sawWarming = false
    stopRef.current?.abort()
    const stop = new AbortController()
    stopRef.current = stop

    try {
      for (;;) {
        if (!alive.current) return
        let response: Response
        try {
          response = await fetch(`/api/horizon/cases/${caseId}/assistant`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: history.slice(-24) }),
            signal: stop.signal,
          })
        } catch {
          const decision = decideTransportFailure(Date.now() - started, sawWarming)
          if (decision.action === "fail") {
            setError(decision.reason === "warming_timeout" ? copy.warmingGiveUp : copy.failed)
            return
          }
          if (decision.action !== "warm") {
            setError(copy.failed)
            return
          }
          sawWarming = true
          setPhase("warming")
          await delay(decision.waitMs, stop.signal)
          continue
        }
        if (!alive.current) return
        const disclosureLang = response.headers.get("x-horizon-disclosure-lang")
        if (disclosureLang) setDisclosure(workerDisclosure(disclosureLang))
        if (response.ok && response.body) {
          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let answer = ""
          setPhase("pending")
          setTurns([...history, { role: "assistant", content: "" }])
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            answer += decoder.decode(value, { stream: true })
            if (!alive.current) return
            setTurns([...history, { role: "assistant", content: answer }])
          }
          return
        }

        let code: string | null = null
        try {
          const data = await response.json() as { code?: unknown }
          code = typeof data.code === "string" ? data.code : null
        } catch {
          code = null
        }
        const decision = decideAssistantAttempt({
          status: response.status,
          code,
          retryAfterHeader: response.headers.get("Retry-After"),
          elapsedMs: Date.now() - started,
          sawWarming,
        })
        if (decision.action === "warm") {
          sawWarming = true
          setError(null)
          setPhase("warming")
          await delay(decision.waitMs, stop.signal)
          continue
        }
        if (decision.action === "fail" && (decision.reason === "unauthorized" || decision.reason === "not_provisioned")) {
          setError(decision.reason === "unauthorized" ? copy.unauthorized : copy.notProvisioned)
          return
        }
        setError(decision.action === "fail" && decision.reason === "warming_timeout" ? copy.warmingGiveUp : copy.failed)
        return
      }
    } catch {
      if (alive.current) setError(copy.failed)
    } finally {
      if (alive.current) setPhase("idle")
    }
  }

  const lastAssistant = [...turns].reverse().find((turn) => turn.role === "assistant")?.content ?? ""
  const canRetry = turns.some((turn) => turn.role === "user")

  function retryLast() {
    const lastUser = [...turns].reverse().find((turn) => turn.role === "user")
    if (!lastUser || phase !== "idle") return
    setInput(lastUser.content)
  }

  return (
    <section className="paper paper-inset space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold">{copy.title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{copy.hint}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {copy.capabilities}:{" "}
          {capabilities
            .map((capability) => capabilityCopy[capability]?.[de ? "de" : "bg"] ?? capability)
            .join(", ")}
        </p>
      </div>

      <AiDisclosure locale={locale} />

      {disclosure ? (
        <p className="text-xs text-muted-foreground">{disclosure}</p>
      ) : null}

      {turns.length > 0 ? (
        <ul className="space-y-2">
          {turns.map((turn, index) => (
            <li
              key={index}
              className={`rounded-md px-3 py-2 text-sm ${
                turn.role === "user" ? "bg-muted" : "border border-border"
              }`}
            >
              <span className="sr-only">{turn.role === "user" ? "User" : "Assistant"}: </span>
              <span className="whitespace-pre-wrap">{turn.content}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {lastAssistant ? (
        <AiOutputActions
          locale={locale}
          text={lastAssistant}
          onRetry={canRetry ? retryLast : undefined}
          disabled={phase !== "idle"}
        />
      ) : null}

      <div className="flex items-start gap-3">
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          rows={2}
          maxLength={30000}
          placeholder={copy.placeholder}
          aria-label={copy.placeholder}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={submit}
          disabled={phase !== "idle"}
          className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
        >
          {phase === "warming" ? copy.warmingButton : phase === "pending" ? copy.pending : copy.send}
        </button>
      </div>

      {phase === "warming" ? (
        <p role="status" className="text-xs text-amber-800 dark:text-amber-200">
          {copy.warming}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  )
}