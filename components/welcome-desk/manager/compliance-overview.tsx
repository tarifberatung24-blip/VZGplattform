"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Download, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DeskCard, DeskEmpty, DeskSectionHeader, DeskStatusBadge, type DeskTone } from "@/components/ui/desk"
import { complianceCsv, complianceLevel, emptyCounts, type ComplianceCounts, type ComplianceLevel } from "@/lib/welcome-desk/compliance"
import { complianceCopy } from "@/lib/welcome-desk/compliance-copy"
import { fill } from "@/lib/welcome-desk/training-copy"
import { caseProgress, displayName, type SiteCase } from "./types"

const TONE: Record<ComplianceLevel, DeskTone> = { urgent: "danger", open: "warning", clear: "success" }
const ORDER: Record<ComplianceLevel, number> = { urgent: 0, open: 1, clear: 2 }

/**
 * Compliance Overview: per worker, what is still open (documents, trainings,
 * company rules, receipts, deadlines), with a CSV export and a group message
 * to the selected workers.
 */
export function ComplianceOverview({ locale, cases }: { locale: string; cases: SiteCase[] }) {
  const copy = locale === "bg" ? complianceCopy.bg : complianceCopy.de
  const [counts, setCounts] = useState<Record<string, ComplianceCounts> | null>(null)
  const [failed, setFailed] = useState(false)
  const [onlyOpen, setOnlyOpen] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const response = await fetch("/api/horizon/welcome-desk/compliance", { cache: "no-store" }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as { counts?: Record<string, ComplianceCounts> }
    if (!response?.ok) {
      setFailed(true)
      return
    }
    setFailed(false)
    setCounts(data.counts ?? {})
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const rows = useMemo(() => cases.map((item) => {
    const progress = caseProgress(item.checklist)
    const c = counts?.[item.id] ?? emptyCounts()
    return { id: item.id, name: displayName(item.title), site: item.institution, counts: c, openSteps: progress.open + progress.blocked, level: complianceLevel(c, progress.open + progress.blocked) }
  }).sort((a, b) => ORDER[a.level] - ORDER[b.level] || a.name.localeCompare(b.name)), [cases, counts])

  const visible = onlyOpen ? rows.filter((row) => row.level !== "clear") : rows
  const allSelected = visible.length > 0 && visible.every((row) => selected.has(row.id))

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function exportCsv() {
    const blob = new Blob([complianceCsv(rows, copy.csvHeaders)], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `welcome-desk-compliance-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  async function send() {
    setSending(true)
    setNotice(null)
    const response = await fetch("/api/horizon/welcome-desk/messages/broadcast", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseIds: [...selected], text }),
    }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as { sent?: number }
    setSending(false)
    if (!response?.ok) {
      setNotice({ ok: false, text: copy.sendFailed })
      return
    }
    setNotice({ ok: true, text: fill(copy.sent, { n: data.sent ?? 0 }) })
    setText("")
    setSelected(new Set())
  }

  const chips = (row: (typeof rows)[number]) => {
    const c = row.counts
    const list: Array<[number, string]> = [
      [row.openSteps, copy.chips.steps],
      [c.trainingsOverdue, copy.chips.trainingsOverdue],
      [c.trainingsFailed, copy.chips.trainingsFailed],
      [c.trainingsOpen - c.trainingsOverdue, copy.chips.trainingsOpen],
      [c.rulesOpen, copy.chips.rulesOpen],
      [c.receiptsPending, copy.chips.receiptsPending],
      [c.deadlinesOverdue, copy.chips.deadlinesOverdue],
      [c.deadlinesSoon, copy.chips.deadlinesSoon],
    ]
    return list.filter(([n]) => n > 0).map(([n, label]) => fill(label, { n }))
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-4">
      <p className="text-sm text-slate-600">{copy.hint}</p>

      <DeskCard>
        <DeskSectionHeader title={copy.title} />
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="size-4" checked={onlyOpen} onChange={(event) => setOnlyOpen(event.target.checked)} />
              {copy.onlyOpen}
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="size-4"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(visible.map((row) => row.id)))}
              />
              {copy.selectAll}
            </label>
          </div>
          <Button type="button" variant="outline" className="min-h-11" onClick={exportCsv} disabled={!counts}>
            <Download className="size-4" aria-hidden="true" />{copy.exportCsv}
          </Button>
        </div>

        {failed ? <p role="alert" className="p-4 text-sm text-red-600">{copy.failed}</p> : counts === null ? (
          <p className="p-4 text-sm text-slate-500">{copy.loading}</p>
        ) : visible.length === 0 ? (
          <div className="p-4"><DeskEmpty>{copy.empty}</DeskEmpty></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((row) => (
              <li key={row.id} className="flex items-start gap-3 px-4 py-3">
                <input type="checkbox" aria-label={row.name} className="mt-1 size-4 shrink-0" checked={selected.has(row.id)} onChange={() => toggle(row.id)} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900">{row.name}</span>
                      {row.site ? <span className="block truncate text-xs text-slate-500">{row.site}</span> : null}
                    </span>
                    <DeskStatusBadge tone={TONE[row.level]}>{copy.level[row.level]}</DeskStatusBadge>
                  </div>
                  {chips(row).length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {chips(row).map((label) => <li key={label} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">{label}</li>)}
                    </ul>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DeskCard>

      <DeskCard>
        <DeskSectionHeader title={copy.broadcastTitle} />
        <div className="space-y-2 p-4">
          <p className="text-xs text-slate-500">{copy.broadcastHint} {fill(copy.selected, { n: selected.size })}</p>
          <textarea
            aria-label={copy.broadcastTitle}
            className="min-h-24 w-full rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-400"
            value={text}
            maxLength={2000}
            placeholder={copy.broadcastPlaceholder}
            onChange={(event) => setText(event.target.value)}
          />
          {notice ? <p role={notice.ok ? "status" : "alert"} className={notice.ok ? "text-sm text-emerald-700" : "text-sm text-red-600"}>{notice.text}</p> : null}
          <Button type="button" className="min-h-11" disabled={sending || selected.size === 0 || !text.trim()} onClick={() => void send()}>
            <Send className="size-4" aria-hidden="true" />
            {sending ? copy.sending : fill(copy.send, { n: selected.size })}
          </Button>
        </div>
      </DeskCard>
    </div>
  )
}
