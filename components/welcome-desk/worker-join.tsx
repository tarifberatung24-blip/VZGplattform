"use client"

import { useState, type FormEvent } from "react"
import { checklistSteps, renderChecklist, type ChecklistItemState } from "@/lib/welcome-desk/checklist"
import { workerCopy, statusLabel } from "@/lib/welcome-desk/pilot-copy"
import { workerDisclosure } from "@/lib/welcome-desk/scope-guard"
import type { WorkerLanguage } from "@/lib/welcome-desk/checklist"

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
  const [step, setStep] = useState<string>(checklistSteps[0].key)
  const [consent, setConsent] = useState(art9OnFile)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const needsArt9 = step === "krankenkasse" && !art9OnFile

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFailed(false)
    setMessage(null)
    if (needsArt9 && !consent) {
      setFailed(true)
      setMessage(copy.art9Needed)
      return
    }
    const data = new FormData(event.currentTarget)
    data.set("step", step)
    if (consent) data.set("consent", "yes")
    setPending(true)
    const response = await fetch(`/api/horizon/welcome-desk/invite/${token}/documents`, { method: "POST", body: data })
    setPending(false)
    if (response.status === 409) {
      setFailed(true)
      setMessage(copy.art9Needed)
      return
    }
    if (!response.ok) {
      setFailed(true)
      setMessage(copy.missing)
      return
    }
    setMessage(copy.saved)
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{workerDisclosure(language)}</p>
      <ol className="space-y-3">
        {steps.map((entry) => (
          <li key={entry.key} className="paper p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">{entry.label}</h2>
              <span className="text-xs text-muted-foreground">{statusLabel[language][entry.status]}</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{entry.explain}</p>
          </li>
        ))}
      </ol>
      <form onSubmit={(event) => void submit(event)} className="paper space-y-3 p-4">
        <label className="block text-sm">
          {copy.step}
          <select name="step" value={step} onChange={(event) => setStep(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2">
            {checklistSteps.map((entry) => <option key={entry.key} value={entry.key}>{entry.label[language]}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          {copy.upload}
          <input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required className="mt-1 block w-full text-sm" />
        </label>
        {step === "krankenkasse" ? (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
            <span>{copy.art9}</span>
          </label>
        ) : null}
        <button type="submit" disabled={pending} className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {pending ? copy.sending : copy.send}
        </button>
        {message ? <p role={failed ? "alert" : "status"} className={failed ? "text-sm text-destructive" : "text-sm"}>{message}</p> : null}
      </form>
    </div>
  )
}
