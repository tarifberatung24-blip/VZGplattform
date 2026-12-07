"use client"

import { useState } from "react"
import { Check, Copy, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react"

type Props = {
  locale: string
  text: string
  onRetry?: () => void
  disabled?: boolean
  className?: string
}

type Feedback = "helpful" | "not_helpful" | null

const copy = {
  bg: {
    copy: "Копирай",
    copied: "Копирано",
    retry: "Опитай пак",
    helpful: "Полезно",
    notHelpful: "Не е полезно",
    feedbackThanks: "Благодарим за обратната връзка.",
    accuracy: "Провери важните факти и срокове преди действие.",
  },
  de: {
    copy: "Kopieren",
    copied: "Kopiert",
    retry: "Erneut versuchen",
    helpful: "Hilfreich",
    notHelpful: "Nicht hilfreich",
    feedbackThanks: "Danke für die Rückmeldung.",
    accuracy: "Prüfe wichtige Fakten und Fristen vor dem nächsten Schritt.",
  },
} as const

export function AiOutputActions({ locale, text, onRetry, disabled, className }: Props) {
  const t = locale === "de" ? copy.de : copy.bg
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)

  async function handleCopy() {
    const value = text.trim()
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard may be unavailable; fail silently.
    }
  }

  return (
    <div className={`space-y-2 ${className ?? ""}`.trim()}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          disabled={disabled || !text.trim()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
        >
          {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
          {copied ? t.copied : t.copy}
        </button>

        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            disabled={disabled}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {t.retry}
          </button>
        ) : null}

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFeedback("helpful")}
            disabled={disabled || !text.trim()}
            aria-pressed={feedback === "helpful"}
            aria-label={t.helpful}
            className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border text-xs transition-colors disabled:opacity-50 ${
              feedback === "helpful"
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <ThumbsUp className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setFeedback("not_helpful")}
            disabled={disabled || !text.trim()}
            aria-pressed={feedback === "not_helpful"}
            aria-label={t.notHelpful}
            className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border text-xs transition-colors disabled:opacity-50 ${
              feedback === "not_helpful"
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <ThumbsDown className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="text-[11px] leading-4 text-muted-foreground">
        {feedback ? t.feedbackThanks + " " : ""}
        {t.accuracy}
      </p>
    </div>
  )
}
