/**
 * Compliance Overview: one row per worker with what is still open across
 * trainings (§ 12 ArbSchG / § 12 BetrSichV instructions), company rules,
 * document receipts and legal deadlines. Pure: the server loads the rows
 * (staff RLS) and this decides the counts and who needs attention.
 *
 * Wording: the overview shows documented status, never "compliant"; open
 * items are a to-do list for the employer, not a legal assessment.
 */

export type ComplianceAssignment = { caseId: string; status: "open" | "passed" | "failed"; dueDate: string | null; readConfirm: boolean }
export type ComplianceReceipt = { caseId: string; requiresAck: boolean; acknowledgedAt: string | null }
export type ComplianceDeadline = { caseId: string; dueDate: string; status: "open" | "done" | "dismissed" }

export type ComplianceCounts = {
  trainingsOpen: number
  trainingsOverdue: number
  trainingsFailed: number
  trainingsPassed: number
  rulesOpen: number
  rulesConfirmed: number
  receiptsPending: number
  receiptsConfirmed: number
  deadlinesOverdue: number
  deadlinesSoon: number
}

export const DEADLINE_SOON_DAYS = 30

export function emptyCounts(): ComplianceCounts {
  return { trainingsOpen: 0, trainingsOverdue: 0, trainingsFailed: 0, trainingsPassed: 0, rulesOpen: 0, rulesConfirmed: 0, receiptsPending: 0, receiptsConfirmed: 0, deadlinesOverdue: 0, deadlinesSoon: 0 }
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function buildComplianceCounts(input: {
  assignments: readonly ComplianceAssignment[]
  receipts: readonly ComplianceReceipt[]
  deadlines: readonly ComplianceDeadline[]
  today?: string
}): Map<string, ComplianceCounts> {
  const today = input.today ?? new Date().toISOString().slice(0, 10)
  const soon = addDays(today, DEADLINE_SOON_DAYS)
  const result = new Map<string, ComplianceCounts>()
  const get = (caseId: string) => {
    let counts = result.get(caseId)
    if (!counts) {
      counts = emptyCounts()
      result.set(caseId, counts)
    }
    return counts
  }
  for (const row of input.assignments) {
    const counts = get(row.caseId)
    if (row.readConfirm) {
      if (row.status === "passed") counts.rulesConfirmed += 1
      else counts.rulesOpen += 1
      continue
    }
    if (row.status === "passed") counts.trainingsPassed += 1
    else if (row.status === "failed") counts.trainingsFailed += 1
    else {
      counts.trainingsOpen += 1
      if (row.dueDate && row.dueDate < today) counts.trainingsOverdue += 1
    }
  }
  for (const row of input.receipts) {
    const counts = get(row.caseId)
    if (row.acknowledgedAt) counts.receiptsConfirmed += 1
    else if (row.requiresAck) counts.receiptsPending += 1
  }
  for (const row of input.deadlines) {
    if (row.status !== "open") continue
    const counts = get(row.caseId)
    if (row.dueDate < today) counts.deadlinesOverdue += 1
    else if (row.dueDate <= soon) counts.deadlinesSoon += 1
  }
  return result
}

/** "urgent": something is overdue or failed; "open": something waits; "clear": nothing open. */
export type ComplianceLevel = "urgent" | "open" | "clear"

export function complianceLevel(counts: ComplianceCounts, openChecklistSteps = 0): ComplianceLevel {
  if (counts.trainingsOverdue > 0 || counts.trainingsFailed > 0 || counts.deadlinesOverdue > 0) return "urgent"
  if (counts.trainingsOpen > 0 || counts.rulesOpen > 0 || counts.receiptsPending > 0 || counts.deadlinesSoon > 0 || openChecklistSteps > 0) return "open"
  return "clear"
}

/** CSV for audits: one row per worker. UTF-8 BOM so Excel opens umlauts and Cyrillic. */
export function complianceCsv(rows: ReadonlyArray<{ name: string; site: string | null; counts: ComplianceCounts; openSteps: number }>, headers: readonly string[]): string {
  const cell = (value: string | number | null) => {
    const text = String(value ?? "")
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
    return /[",;\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  const lines = [headers.map(cell).join(";")]
  for (const row of rows) {
    const c = row.counts
    lines.push([row.name, row.site, row.openSteps, c.trainingsOpen, c.trainingsOverdue, c.trainingsPassed, c.rulesOpen, c.rulesConfirmed, c.receiptsPending, c.receiptsConfirmed, c.deadlinesOverdue, c.deadlinesSoon].map(cell).join(";"))
  }
  return `﻿${lines.join("\r\n")}\r\n`
}
