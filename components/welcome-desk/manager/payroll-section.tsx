"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CircleCheck, Printer, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { stepShortLabel } from "@/lib/welcome-desk/pilot-copy"
import { payrollCopyFor } from "@/lib/welcome-desk/payroll-copy"
import type { PayrollSummary } from "@/lib/welcome-desk/payroll-server"

/**
 * Per-step due date and assignee, the payroll-ready state and the human
 * handoff for one case. Self-contained: it reads and writes through the
 * checklist and payroll-handoff APIs and asks the parent to reload afterwards.
 */
export function PayrollSection({
  caseId,
  locale,
  refreshKey,
  onChanged,
}: {
  caseId: string
  locale: string
  /** Changes when the parent's checklist changes, so readiness is re-read. */
  refreshKey: string
  onChanged?: () => void
}) {
  const copy = payrollCopyFor(locale)
  const labels = stepShortLabel[locale === "bg" ? "bg" : "de"] ?? stepShortLabel.de
  const [summary, setSummary] = useState<PayrollSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const response = await fetch(`/api/horizon/welcome-desk/payroll-handoff?caseId=${encodeURIComponent(caseId)}`, { cache: "no-store" })
    if (!response.ok) {
      setError(copy.loadFailed)
      return
    }
    setSummary((await response.json()) as PayrollSummary)
    setError(null)
  }, [caseId, copy.loadFailed])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  async function patchStep(stepKey: string, patch: { dueDate?: string | null; assigneeId?: string | null }) {
    const response = await fetch("/api/horizon/welcome-desk/checklist", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId, stepKey, ...patch }),
    })
    if (!response.ok) setError(copy.saveFailed)
    await load()
    // The site list (readiness board, task list) shows due dates and assignees too.
    if (response.ok) onChanged?.()
  }

  async function handOff() {
    setBusy(true)
    const response = await fetch("/api/horizon/welcome-desk/payroll-handoff", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId }),
    })
    setBusy(false)
    if (!response.ok && response.status !== 409) setError(copy.saveFailed)
    await load()
    onChanged?.()
  }

  if (!summary) {
    return error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null
  }

  const staffName = (userId: string | null) => {
    const person = summary.staff.find((row) => row.userId === userId)
    return person ? person.displayName || `${copy.staffFallback} · ${person.role}` : copy.unassigned
  }
  const dateFormat = new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "de-DE", { dateStyle: "medium", timeStyle: "short" })

  return (
    <section aria-labelledby={`payroll-${caseId}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={`payroll-${caseId}`} className="text-sm font-semibold text-slate-900">{copy.section}</h2>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-medium",
            summary.handoff || summary.readiness.ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700",
          )}
        >
          {summary.handoff ? copy.handedOff : summary.readiness.ready ? copy.ready : copy.notReady}
        </span>
      </div>

      {!summary.readiness.ready && !summary.handoff ? (
        <p className="mb-3 text-xs text-slate-500">
          {copy.missingLead} {summary.readiness.missing.map((key) => labels[key] ?? key).join(", ")}
        </p>
      ) : null}

      {summary.metaAvailable ? (
        <div className="space-y-2">
          {summary.steps.map((step) => (
            <div key={step.key} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-slate-100 p-2 text-xs">
              <span className="min-w-0 truncate text-slate-700">
                {labels[step.key] ?? step.key}
                {step.overdue ? <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-red-700">{copy.overdue}</span> : null}
              </span>
              <input
                type="date"
                aria-label={`${labels[step.key] ?? step.key}: ${copy.dueDate}`}
                value={step.dueDate ?? ""}
                onChange={(event) => void patchStep(step.key, { dueDate: event.target.value || null })}
                className="rounded border border-slate-200 px-1.5 py-1 text-slate-700"
              />
              <select
                aria-label={`${labels[step.key] ?? step.key}: ${copy.assignee}`}
                value={step.assigneeId ?? ""}
                onChange={(event) => void patchStep(step.key, { assigneeId: event.target.value || null })}
                className="col-span-2 rounded border border-slate-200 px-1.5 py-1 text-slate-700"
              >
                <option value="">{copy.unassigned}</option>
                {summary.staff.map((person) => (
                  <option key={person.userId} value={person.userId}>{staffName(person.userId)}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-400">{copy.metaPending}</p>
      )}

      {error ? <p role="alert" className="mt-2 text-xs text-red-600">{error}</p> : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {summary.handoff ? (
          <p className="flex items-center gap-1.5 text-xs text-slate-600">
            <CircleCheck className="size-4 text-emerald-600" aria-hidden="true" />
            {copy.handedOffBy} {summary.handoff.handedOffByName || copy.staffFallback} · {dateFormat.format(new Date(summary.handoff.handedOffAt))}
          </p>
        ) : summary.mayHandOff ? (
          <Button type="button" size="sm" disabled={!summary.readiness.ready || busy} onClick={() => void handOff()}>
            <Send className="size-4" aria-hidden="true" />
            {busy ? copy.handingOff : copy.handOff}
          </Button>
        ) : (
          <p className="text-xs text-slate-400">{summary.organizationId ? copy.onlyAdmins : copy.privateCase}</p>
        )}
        <Button asChild type="button" variant="outline" size="sm" className="border-slate-200 text-slate-700">
          <Link href={`/${locale}/welcome-desk/standort/handoff/${caseId}`} target="_blank">
            <Printer className="size-4" aria-hidden="true" />
            {copy.print}
          </Link>
        </Button>
      </div>
    </section>
  )
}
