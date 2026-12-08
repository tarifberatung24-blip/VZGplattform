"use client"

import { FormEvent, useState } from "react"
import Link from "next/link"
import { ArrowRight, Loader2, MessageCircle, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Locale } from "@/lib/i18n/dictionaries"
import type { AssistantReply } from "@/lib/customer-assistant"

const copy = {
  de: {
    title: "Fragen zu Leistungen und Tarifen?",
    description: "Ich antworte aus geprüften HORIZON-Inhalten. Persönliche Entscheidungen und verbindliche Beratung übernimmt ein Mensch.",
    placeholder: "Zum Beispiel: Wie melde ich meinen Wohnsitz an?",
    ask: "Frage senden",
    asking: "Prüfe geprüfte Inhalte …",
    sources: "Quellen",
    human: "Menschliche Beratung anfragen",
    error: "Die Anfrage konnte gerade nicht verarbeitet werden. Bitte versuche es erneut.",
    disclosure: "Keine erfundenen Preise, Deckungen oder individuellen Empfehlungen.",
  },
  bg: {
    title: "Въпроси за услуги и тарифи?",
    description: "Отговарям от проверено съдържание на HORIZON. Личните решения и обвързващите съвети се поемат от човек.",
    placeholder: "Например: Как се регистрира адрес в Германия?",
    ask: "Изпрати въпроса",
    asking: "Проверявам проверено съдържание …",
    sources: "Източници",
    human: "Поискай човешка консултация",
    error: "Заявката не можа да бъде обработена. Опитай отново.",
    disclosure: "Без измислени цени, покрития или индивидуални препоръки.",
  },
} as const

export function CustomerAssistant({ locale }: { locale: Locale }) {
  const labels = copy[locale]
  const [question, setQuestion] = useState("")
  const [reply, setReply] = useState<AssistantReply | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!question.trim() || loading) return
    setLoading(true)
    setError(false)
    try {
      const response = await fetch("/api/customer-assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, locale }),
      })
      if (!response.ok) throw new Error("request failed")
      setReply(await response.json() as AssistantReply)
    } catch {
      setError(true)
      setReply(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8" aria-labelledby="customer-assistant-title">
      <div className="mb-6 flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 p-3 text-primary"><MessageCircle aria-hidden="true" className="size-5" /></span>
        <div>
          <h1 id="customer-assistant-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">{labels.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{labels.description}</p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="customer-question" className="sr-only">{labels.placeholder}</label>
        <textarea
          id="customer-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={labels.placeholder}
          maxLength={600}
          rows={4}
          className="w-full resize-y rounded-xl border border-input bg-background px-4 py-3 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
          required
        />
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck aria-hidden="true" className="size-4 text-primary" />{labels.disclosure}</p>
          <Button type="submit" disabled={loading || !question.trim()}>
            {loading ? <><Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin" />{labels.asking}</> : <>{labels.ask}<ArrowRight aria-hidden="true" className="ml-2 size-4" /></>}
          </Button>
        </div>
      </form>

      {error && <p role="alert" className="mt-5 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{labels.error}</p>}

      {reply && (
        <div className="mt-6 rounded-xl border border-border bg-background p-5" aria-live="polite">
          <p className="whitespace-pre-line text-sm leading-7 text-foreground">{reply.answer}</p>
          {reply.sources.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <h2 className="text-sm font-semibold">{labels.sources}</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {reply.sources.map((source) => <li key={source.url}><a className="text-primary underline underline-offset-4" href={source.url} target="_blank" rel="noreferrer">{source.label}</a></li>)}
              </ul>
            </div>
          )}
          {reply.mode === "HUMAN_HANDOFF" && (
            <Button asChild variant="outline" className={cn("mt-5")}>
              <Link href={`/${locale}/contact`}>{labels.human}<ArrowRight aria-hidden="true" className="ml-2 size-4" /></Link>
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
