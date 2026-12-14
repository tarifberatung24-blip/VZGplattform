/**
 * HORIZON Control Tower — the unified view model.
 *
 * One place that reads the owner's whole position: personal and business, cases,
 * deadlines, documents, agent activity and pending approvals. This module is a
 * *view model*: it takes the pieces the caller already loaded from the existing
 * systems and arranges them. It reads no database, starts no run and approves
 * nothing.
 *
 * The rule that keeps it honest: every section can be empty, and an empty
 * section is a state the UI names, not a zero that looks like a measurement. A
 * section whose source was unavailable is reported as `unavailable`, distinct
 * from `empty`, so the tower never implies coverage it did not have.
 */

import type { Locale } from "@/lib/i18n/dictionaries"
import type { NextAction } from "@/lib/welcome-desk/next-actions"

/** Whether a section has data, is genuinely empty, or could not be loaded. */
export const SECTION_STATES = ["ready", "empty", "unavailable"] as const
export type SectionState = (typeof SECTION_STATES)[number]

export type TowerCase = {
  id: string
  title: string
  /** Canonical case status, as the engine reports it. */
  status: string
  createdAt: string
  /** `personal` or `business` — which side of the product the case belongs to. */
  scope: "personal" | "business"
}

export type TowerDeadline = {
  id: string
  title: string
  dueAt: string | null
  status: string
  /** Where the deadline comes from: a saved reminder, an explained letter or a Welcome Desk worker. */
  source?: "reminder" | "letter" | "worker"
  /** Locale-free path to act on the deadline; defaults to the dashboard. */
  href?: string
}

export type TowerDocument = {
  id: string
  filename: string
  /** `needs_review`, `processed`, … as the document system reports it. */
  processingStatus: string
  createdAt: string
  /** `upload` for the document inbox, `letter` for a letter attached to a case. */
  kind?: "upload" | "letter"
  /** Locale-free path to the document; defaults to the document inbox. */
  href?: string
}

export type TowerContract = {
  id: string
  title: string
  providerName: string | null
  status: string
  cancellationDeadline: string | null
}

export type TowerNotification = {
  id: string
  kind: string
  payload: Record<string, unknown>
  createdAt: string
  readAt: string | null
}

export type TowerHistoryEvent = {
  id: string
  action: string
  caseId: string | null
  createdAt: string
}

export type TowerRun = {
  id: string
  objective: string
  status: string
  createdAt: string
}

export type TowerApproval = {
  id: string
  /** What needs the decision. */
  summary: string
  /** The run or case the approval belongs to. */
  runId: string
  requestedAt: string
}

export type ControlTowerInput = {
  locale: Locale
  firstName: string | null
  /** `null` when the business profile could not be loaded (e.g. migration absent). */
  businessProfile: { businessName: string; industry: string | null } | null
  cases: TowerCase[] | null
  deadlines: TowerDeadline[] | null
  documents: TowerDocument[] | null
  /** The household's contracts; `null` when they could not be loaded. */
  contracts?: TowerContract[] | null
  /** The user's own inbox messages; `null` when they could not be loaded. */
  notifications?: TowerNotification[] | null
  /** The user's own audit trail, newest first; `null` when it could not be loaded. */
  history?: TowerHistoryEvent[] | null
  /** Whether the user has a Welcome Desk membership or Welcome Desk cases. */
  showWelcomeDesk?: boolean
  runs: TowerRun[] | null
  approvals: TowerApproval[] | null
  /** Role-scoped Welcome Desk actions; `null` means at least one source was unavailable. */
  nextActions: NextAction[] | null
  /** Agent runs waiting for a human decision, from the run summary. */
  awaitingApprovalCount: number | null
}

export type ControlTowerSection<T> = {
  state: SectionState
  items: T[]
}

function section<T>(items: T[] | null, isEmpty: (items: T[]) => boolean = (list) => list.length === 0): ControlTowerSection<T> {
  if (items === null) return { state: "unavailable", items: [] }
  return { state: isEmpty(items) ? "empty" : "ready", items }
}

export type ControlTowerViewModel = {
  locale: Locale
  firstName: string | null
  hasBusinessProfile: boolean
  businessName: string | null
  personalCases: ControlTowerSection<TowerCase>
  businessCases: ControlTowerSection<TowerCase>
  deadlines: ControlTowerSection<TowerDeadline>
  documents: ControlTowerSection<TowerDocument>
  contracts: ControlTowerSection<TowerContract>
  notifications: ControlTowerSection<TowerNotification>
  history: ControlTowerSection<TowerHistoryEvent>
  showWelcomeDesk: boolean
  runs: ControlTowerSection<TowerRun>
  approvals: ControlTowerSection<TowerApproval>
  nextActions: ControlTowerSection<NextAction>
  awaitingApprovalCount: number | null
  /** A single ordered list of the next things to look at, across all sections. */
  attention: AttentionItem[]
}

/** The kind of attention item, so the UI can route and label it without guessing. */
export const ATTENTION_KINDS = ["approval", "deadline", "document_review"] as const
export type AttentionKind = (typeof ATTENTION_KINDS)[number]

export type AttentionItem = {
  kind: AttentionKind
  id: string
  title: string
  /** Sort key: earlier is more urgent. ISO date, or `""` for undated. */
  sortKey: string
  href: string
}

/**
 * Builds the ordered attention list. Order is: approvals first (a human is
 * blocking work), then deadlines by date, then documents awaiting review. An
 * undated deadline sorts last, because it has no urgency we can prove.
 */
export function buildAttentionList(input: ControlTowerInput): AttentionItem[] {
  const items: AttentionItem[] = []
  for (const approval of input.approvals ?? []) {
    items.push({ kind: "approval", id: approval.id, title: approval.summary, sortKey: approval.requestedAt, href: `/${input.locale}/business` })
  }
  for (const deadline of input.deadlines ?? []) {
    if (deadline.status !== "open" && deadline.status !== "due") continue
    // Letter and Welcome Desk deadlines only need attention inside the seven-day window.
    if ((deadline.source === "letter" || deadline.source === "worker") && deadline.status !== "due") continue
    items.push({ kind: "deadline", id: deadline.id, title: deadline.title, sortKey: deadline.dueAt ?? "", href: `/${input.locale}${deadline.href ?? "/dashboard"}` })
  }
  for (const document of input.documents ?? []) {
    if (document.processingStatus !== "needs_review") continue
    items.push({ kind: "document_review", id: document.id, title: document.filename, sortKey: document.createdAt, href: `/${input.locale}${document.href ?? "/documents"}` })
  }
  const rank: Record<AttentionKind, number> = { approval: 0, deadline: 1, document_review: 2 }
  return items.sort((a, b) => rank[a.kind] - rank[b.kind] || (a.sortKey || "9999").localeCompare(b.sortKey || "9999") || a.id.localeCompare(b.id))
}

/** Assembles the tower from the caller's loaded pieces. Pure and total. */
export function buildControlTower(input: ControlTowerInput): ControlTowerViewModel {
  const allCases = input.cases ?? []
  const personal = allCases.filter((item) => item.scope === "personal")
  const business = allCases.filter((item) => item.scope === "business")

  return {
    locale: input.locale,
    firstName: input.firstName,
    hasBusinessProfile: input.businessProfile !== null,
    businessName: input.businessProfile?.businessName ?? null,
    personalCases: section(input.cases === null ? null : personal),
    businessCases: section(input.cases === null ? null : business),
    deadlines: section(input.deadlines),
    documents: section(input.documents),
    contracts: section(input.contracts === undefined ? [] : input.contracts),
    notifications: section(input.notifications === undefined ? [] : input.notifications),
    history: section(input.history === undefined ? [] : input.history),
    showWelcomeDesk: input.showWelcomeDesk ?? false,
    runs: section(input.runs),
    approvals: section(input.approvals),
    nextActions: section(input.nextActions),
    awaitingApprovalCount: input.awaitingApprovalCount,
    attention: buildAttentionList(input),
  }
}
