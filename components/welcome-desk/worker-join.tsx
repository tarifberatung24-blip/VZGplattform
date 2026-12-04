"use client"

import { useState, type FormEvent } from "react"
import { Check, FileUp } from "lucide-react"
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

const IDLE_CARD: CardState = { pending: false, failed: false, message: null }

/**
 * The worker's mobile view: one card per step, each card takes its document.
 * No step picker, no paragraphs — a card is a label, its papers and one button.
 */
export function WorkerJoin({
  token,
  language,
  items,
  art9OnFile,
}: {
  token: string
  language: WorkerLanguage
  items: ChecklistItemState[]
  art9OnFile: boolean
}) {
  const copy = workerCopy[language]
  const steps = renderChecklist(items, language)
  const [art9, setArt9] = useState(art9OnFile)
  const [cards, setCards] = useState<Record<string, CardState>>({})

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
      {steps.map((entry) => {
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
      })}

      <p className="px-1 pt-2 text-[11px] leading-4 text-muted-foreground">{workerDisclosure(language)}</p>
    </div>
  )
}
