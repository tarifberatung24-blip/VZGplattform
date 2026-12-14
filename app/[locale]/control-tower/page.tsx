import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ControlTower } from "@/components/control-tower/control-tower"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { isLocale, defaultLocale, type Locale } from "@/lib/i18n/dictionaries"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"
import { createCaseEngine } from "@/lib/horizon/case"
import { createAgentRunService } from "@/lib/horizon/agent-runs"
import { buildControlTower, type ControlTowerInput } from "@/lib/control-tower/view-model"
import {
  buildNextActions,
  type NextAction,
  type NextActionChecklistItem,
  type NextActionDecision,
  type NextActionDocument,
  type NextActionNotification,
  type NextActionRole,
} from "@/lib/welcome-desk/next-actions"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { isWelcomeDeskScope, WELCOME_DESK_MODULE, withModuleColumn } from "@/lib/welcome-desk/case-module"
import type { WelcomeDeskMembership } from "@/lib/welcome-desk/access"
import { classifyDeadline, DEADLINE_KINDS, type DeadlineKind } from "@/lib/welcome-desk/deadline-rules"
import { buildSnapshotLetters, type AnalysisRow, type DeadlineStatusRow } from "@/lib/letters/deadline-guard"
import { LETTER_EXPLANATION_KIND } from "@/lib/letters/explanation"
import { controlTowerCopy, type ControlTowerCopy } from "@/lib/control-tower/copy"
import { isAgentCoreEnabled } from "@/lib/agent-core/config"
import type { TowerContract, TowerDeadline, TowerDocument, TowerHistoryEvent, TowerNotification } from "@/lib/control-tower/view-model"

type WelcomeDeskCaseRow = {
  id: string
  owner_id: string
  organization_id: string | null
  title: string
  horizon_module: string | null
  module?: string | null
}

type ChecklistRow = {
  case_id: string
  owner_id: string
  step_key: string
  status: string
  due_date: string | null
  assignee_id: string | null
}

type CandidateEventRow = {
  id: string
  candidate_id: string
  event_type: string
  action: Record<string, unknown>
  created_at: string
}

type CandidateDocumentRow = {
  id: string
  owner_id: string
  candidate_id: string
  created_at: string
}

type SourceDocumentRow = {
  id: string
  owner_id: string
  case_id: string
  created_at: string
}

type ServerSupabase = Awaited<ReturnType<typeof createClient>>

async function loadWelcomeDeskNextActions(
  supabase: ServerSupabase,
  userId: string,
  now: string,
  memberships: WelcomeDeskMembership[] | null,
  state: { hasCases: boolean },
): Promise<NextAction[] | null> {
  if (memberships === null) return null

  const privileged = memberships.filter((row) => row.role === "owner" || row.role === "admin")
  const memberOrgs = memberships.filter((row) => row.role === "member")
  const role: NextActionRole = privileged.some((row) => row.role === "owner")
    ? "owner"
    : privileged.length > 0
      ? "admin"
      : memberOrgs.length > 0
        ? "member"
        : "worker"
  const organizationIds = role === "owner" || role === "admin"
    ? [...new Set(privileged.map((row) => row.organizationId))]
    : role === "member"
      ? [...new Set(memberOrgs.map((row) => row.organizationId))]
      : []

  const readCases = (scope: "private" | "organizations") =>
    withModuleColumn<WelcomeDeskCaseRow[]>((hasModule) => {
      const base = supabase
        .from("cases")
        .select(hasModule
          ? "id, owner_id, organization_id, title, horizon_module, module"
          : "id, owner_id, organization_id, title, horizon_module")
        .eq("horizon_module", "unterlagen_erklaeren")
      const scoped = hasModule
        ? base.eq("module", WELCOME_DESK_MODULE)
        : base.like("title", "Welcome Desk ·%")
      const query = scope === "private"
        ? scoped.eq("owner_id", userId).is("organization_id", null)
        : scoped.in("organization_id", organizationIds)
      return query as unknown as PromiseLike<{
        data: WelcomeDeskCaseRow[] | null
        error: { code?: string | null; message?: string | null } | null
      }>
    })

  const [privateCases, organizationCases] = await Promise.all([
    readCases("private"),
    organizationIds.length > 0
      ? readCases("organizations")
      : Promise.resolve({ data: [] as WelcomeDeskCaseRow[], error: null }),
  ])
  if (privateCases.error || privateCases.data === null || organizationCases.error || organizationCases.data === null) {
    return null
  }
  const cases = [...privateCases.data, ...organizationCases.data]
    .filter((row) => row.horizon_module === "unterlagen_erklaeren" && isWelcomeDeskScope(row))
  const caseIds = [...new Set(cases.map((row) => row.id))]
  state.hasCases = caseIds.length > 0

  const checklistResult = caseIds.length > 0
    ? await supabase
        .from("welcome_desk_checklist_items")
        .select("case_id, owner_id, step_key, status, due_date, assignee_id")
        .in("case_id", caseIds)
    : { data: [] as ChecklistRow[], error: null }
  if (checklistResult.error || checklistResult.data === null) return null
  const items = ((checklistResult.data ?? []) as unknown as ChecklistRow[]).map((row): NextActionChecklistItem => ({
    id: `${row.case_id}:${row.step_key}`,
    caseId: row.case_id,
    ownerId: row.owner_id,
    stepKey: row.step_key,
    status: row.status,
    dueAt: row.due_date,
    assigneeId: row.assignee_id,
  }))

  let notifications: NextActionNotification[] | null = []
  let pendingDecisions: NextActionDecision[] | null = []
  let unverifiedDocs: NextActionDocument[] | null = []
  if (role === "member") {
    const result = await supabase
      .from("welcome_desk_notifications")
      .select("id, read_at")
      .eq("recipient_user_id", userId)
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(50)
    if (result.error || result.data === null) return null
    notifications = (result.data ?? []).map((row) => ({ id: row.id, readAt: row.read_at }))
  } else if (role === "owner" || role === "admin") {
    if (organizationIds.length > 0) {
      const [eventsResult, documentsResult] = await Promise.all([
        supabase
          .from("welcome_desk_candidate_agent_events")
          .select("id, candidate_id, event_type, action, created_at")
          .in("organization_id", organizationIds)
          .in("event_type", ["review_requested", "review_approved", "review_rejected"])
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("welcome_desk_candidate_documents")
          .select("id, owner_id, candidate_id, created_at")
          .in("organization_id", organizationIds)
          .is("human_verified_at", null)
          .limit(100),
      ])
      if (eventsResult.error || eventsResult.data === null || documentsResult.error || documentsResult.data === null) return null

      const events = eventsResult.data as unknown as CandidateEventRow[]
      const decidedIds = new Set(
        events
          .filter((event) => event.event_type === "review_approved" || event.event_type === "review_rejected")
          .map((event) => event.action.source_event_id)
          .filter((id): id is string => typeof id === "string"),
      )
      pendingDecisions = events
        .filter((event) => event.event_type === "review_requested" && !decidedIds.has(event.id))
        .map((event) => ({ id: event.id, candidateId: event.candidate_id, createdAt: event.created_at }))
      unverifiedDocs = (documentsResult.data as unknown as CandidateDocumentRow[])
        .map((document) => ({
          id: document.id,
          ownerId: document.owner_id,
          caseId: null,
          candidateId: document.candidate_id,
          createdAt: document.created_at,
        }))
    }
  } else if (caseIds.length > 0) {
    const result = await supabase
      .from("source_documents")
      .select("id, owner_id, case_id, created_at")
      .eq("owner_id", userId)
      .in("case_id", caseIds)
      .neq("status", "READY")
    if (result.error || result.data === null) return null
    unverifiedDocs = (result.data as unknown as SourceDocumentRow[])
      .map((document) => ({
        id: document.id,
        ownerId: document.owner_id,
        caseId: document.case_id,
        candidateId: null,
        createdAt: document.created_at,
      }))
  }

  return buildNextActions({
    role,
    userId,
    items,
    notifications,
    pendingDecisions,
    unverifiedDocs,
    now,
  })
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const WORKER_DEADLINE_ROLES = new Set(["owner", "admin", "member"])

/** `due` inside the seven-day window or overdue, `open` otherwise (Europe/Berlin calendar days). */
function deadlineStatus(dueDate: string): "due" | "open" {
  try {
    const classification = classifyDeadline(dueDate)
    return classification === "overdue" || classification === "due_7" ? "due" : "open"
  } catch {
    return "open"
  }
}

/**
 * Welcome Desk worker deadlines, only for organizations where the user is an
 * owner, admin or member (RLS enforces the same rule). A missing table or any
 * error degrades to an empty list.
 */
async function loadWorkerDeadlines(
  supabase: ServerSupabase,
  memberships: WelcomeDeskMembership[] | null,
  copy: ControlTowerCopy,
): Promise<TowerDeadline[]> {
  const organizationIds = [...new Set((memberships ?? []).filter((row) => WORKER_DEADLINE_ROLES.has(row.role)).map((row) => row.organizationId))]
  if (organizationIds.length === 0) return []
  try {
    const { data, error } = await supabase
      .from("welcome_desk_worker_deadlines")
      .select("id, kind, due_date, status")
      .in("organization_id", organizationIds)
      .eq("status", "open")
      .order("due_date", { ascending: true })
      .limit(20)
    if (error || !data) return []
    return (data as unknown as Array<{ id: string; kind: string; due_date: string; status: string }>)
      .filter((row) => (DEADLINE_KINDS as readonly string[]).includes(row.kind) && DATE_ONLY.test(row.due_date))
      .map((row) => ({
        id: `worker:${row.id}`,
        title: copy.workerDeadlineKinds[row.kind as DeadlineKind],
        dueAt: row.due_date,
        status: deadlineStatus(row.due_date),
        source: "worker" as const,
        href: "/welcome-desk/standort?view=people",
      }))
  } catch {
    return []
  }
}

/**
 * Deadlines HORIZON read from the user's explained letters, minus the ones the
 * user marked done. Only the date, the document id and the filename are used;
 * no letter text is read into the tower and nothing leaves the server.
 */
async function loadLetterDeadlines(
  supabase: ServerSupabase,
  userId: string,
  householdId: string,
  copy: ControlTowerCopy,
): Promise<TowerDeadline[]> {
  try {
    const [analyses, statuses] = await Promise.all([
      supabase
        .from("document_analysis_results")
        .select("document_id,created_at,result")
        .eq("user_id", userId)
        .eq("result->>kind", LETTER_EXPLANATION_KIND)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("letter_deadline_status").select("document_id,done_at,override_date").eq("user_id", userId).limit(400),
    ])
    // Without the status table a "done" could not be honoured, so no letter deadlines are shown.
    if (analyses.error || statuses.error) return []
    const letters = buildSnapshotLetters((analyses.data ?? []) as AnalysisRow[], (statuses.data ?? []) as DeadlineStatusRow[])
      .map((letter) => ({ documentId: letter.documentId, done: letter.done, date: letter.overrideDate ?? letter.deadline }))
      .filter((letter): letter is { documentId: string; done: boolean; date: string } => !letter.done && typeof letter.date === "string" && DATE_ONLY.test(letter.date))
      .slice(0, 20)
    if (letters.length === 0) return []
    const names = await supabase
      .from("documents")
      .select("id,original_filename")
      .eq("household_id", householdId)
      .in("id", letters.map((letter) => letter.documentId))
    const filenames = new Map(((names.error ? [] : names.data) ?? []).map((row) => [row.id as string, row.original_filename as string | null]))
    return letters.map((letter) => {
      const filename = filenames.get(letter.documentId)
      return {
        id: `letter:${letter.documentId}`,
        title: filename ? `${copy.letterDeadline}: ${filename}` : copy.letterDeadline,
        dueAt: letter.date,
        status: deadlineStatus(letter.date),
        source: "letter" as const,
        href: `/dashboard?view=brief&doc=${encodeURIComponent(letter.documentId)}`,
      }
    })
  } catch {
    return []
  }
}

const SOURCE_STATUS: Record<string, string> = {
  UPLOADED: "pending",
  EXTRACTING: "running",
  READY: "processed",
  NEEDS_CONFIRMATION: "needs_review",
  FAILED: "failed",
}

/** Letters attached to the user's own cases (owner-scoped like the case repository). */
async function loadCaseLetters(
  supabase: ServerSupabase,
  userId: string,
  caseTitles: Map<string, string>,
  copy: ControlTowerCopy,
): Promise<TowerDocument[]> {
  try {
    const { data, error } = await supabase
      .from("source_documents")
      .select("id, case_id, status, created_at")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false })
      .limit(20)
    if (error || !data) return []
    return (data as unknown as Array<{ id: string; case_id: string; status: string; created_at: string }>).map((row) => ({
      id: `letter:${row.id}`,
      filename: caseTitles.get(row.case_id) ?? copy.letterFallback,
      processingStatus: SOURCE_STATUS[row.status] ?? "pending",
      createdAt: row.created_at,
      kind: "letter" as const,
      href: `/guide/${encodeURIComponent(row.case_id)}`,
    }))
  } catch {
    return []
  }
}

/** The household's contracts, read exactly as the dashboard reads them (household-scoped, RLS). */
async function loadContracts(supabase: ServerSupabase, householdId: string): Promise<TowerContract[] | null> {
  try {
    const { data, error } = await supabase
      .from("contracts")
      .select("id,title,provider_name,status,cancellation_deadline")
      .eq("household_id", householdId)
      .order("cancellation_deadline", { ascending: true, nullsFirst: false })
      .limit(20)
    if (error || !data) return null
    return data.map((row) => ({
      id: row.id as string,
      title: row.title as string,
      providerName: (row.provider_name as string | null) ?? null,
      status: row.status as string,
      cancellationDeadline: (row.cancellation_deadline as string | null) ?? null,
    }))
  } catch {
    return null
  }
}

/** The user's inbox, read like `GET /api/notifications` (own rows, RLS); unread first, ten at most. */
async function loadNotifications(supabase: ServerSupabase, userId: string): Promise<TowerNotification[] | null> {
  try {
    const { data, error } = await supabase
      .from("user_notifications")
      .select("id,kind,payload,created_at,read_at")
      .eq("user_id", userId)
      .neq("kind", "report_day14")
      .order("created_at", { ascending: false })
      .limit(50)
    if (error || !data) return null
    const rows = (data as unknown as Array<{ id: string; kind: string; payload: unknown; created_at: string; read_at: string | null }>).map((row) => ({
      id: row.id,
      kind: row.kind,
      payload: row.payload && typeof row.payload === "object" && !Array.isArray(row.payload) ? (row.payload as Record<string, unknown>) : {},
      createdAt: row.created_at,
      readAt: row.read_at,
    }))
    return [...rows.filter((row) => row.readAt === null), ...rows.filter((row) => row.readAt !== null)].slice(0, 10)
  } catch {
    return null
  }
}

/** The user's own audit trail (cases and other actions), newest first. Metadata is never read. */
async function loadHistory(supabase: ServerSupabase, userId: string): Promise<TowerHistoryEvent[] | null> {
  try {
    const { data, error } = await supabase
      .from("audit_events")
      .select("id,action,case_id,created_at")
      .eq("actor_id", userId)
      .order("created_at", { ascending: false })
      .limit(20)
    if (error || !data) return null
    return (data as unknown as Array<{ id: string; action: string; case_id: string | null; created_at: string }>).map((row) => ({
      id: String(row.id),
      action: row.action,
      caseId: row.case_id,
      createdAt: row.created_at,
    }))
  } catch {
    return null
  }
}

export const metadata: Metadata = {
  title: "Контролна кула",
  description:
    "Единен изглед: лични и бизнес дела, срокове, документи, активност на агентите и чакащи одобрения. / Einheitliche Ansicht: persönliche und geschäftliche Vorgänge, Fristen, Dokumente, Agenten-Aktivität und offene Freigaben.",
}

/**
 * The unified Control Tower.
 *
 * It reads the owner's position from the existing systems — the case engine, the
 * document and deadline tables, the business profile and the agent-runs API — and
 * assembles them into one view. It creates no second store and writes nothing.
 *
 * Every source is fetched defensively: a missing migration or an unavailable
 * service yields `null` for that section, which the view model reports as
 * `unavailable`, never as an empty list. A signed-out visitor is redirected to
 * the localized login exactly like every other protected surface.
 */
/** Earliest first; an undated deadline sorts last. */
function sortDeadlines(items: TowerDeadline[]): TowerDeadline[] {
  return [...items].sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999") || a.id.localeCompare(b.id))
}

export default async function ControlTowerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/control-tower`))

  const householdId = await ensureHousehold(supabase)
  const engine = await createCaseEngine()
  const runsContext = await createAgentRunService()
  const copy = controlTowerCopy[locale]
  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  const welcomeDeskState = { hasCases: false }

  const [casesResult, deadlinesResult, documentsResult, businessResult, runsResult, runSummary, nextActionsResult, contracts, notifications, history, workerDeadlines, letterDeadlines] = await Promise.all([
    engine.repository ? engine.repository.listMine(100) : Promise.resolve({ data: null, error: null }),
    supabase.from("deadlines").select("id,title,due_at,status").eq("user_id", user.id).order("due_at", { ascending: true, nullsFirst: false }).limit(20),
    supabase.from("documents").select("id,original_filename,processing_status,created_at").eq("household_id", householdId).order("created_at", { ascending: false }).limit(20),
    // The business profile lives in its own migration; when it is absent the
    // query errors and the section is reported unavailable, not empty.
    supabase.from("business_profiles").select("business_name,industry").eq("owner_id", user.id).maybeSingle(),
    runsContext.service ? runsContext.service.runs.listRuns({ limit: 20 }) : Promise.resolve({ data: null, error: null }),
    runsContext.service ? runsContext.service.runs.summarizeRuns() : Promise.resolve({ data: null, error: null }),
    loadWelcomeDeskNextActions(supabase, user.id, new Date().toISOString(), memberships, welcomeDeskState),
    loadContracts(supabase, householdId),
    loadNotifications(supabase, user.id),
    loadHistory(supabase, user.id),
    loadWorkerDeadlines(supabase, memberships, copy),
    loadLetterDeadlines(supabase, user.id, householdId, copy),
  ])

  const caseTitles = new Map(
    casesResult.error || casesResult.data === null ? [] : (casesResult.data ?? []).map((item) => [item.id, item.title] as const),
  )
  const caseLetters = await loadCaseLetters(supabase, user.id, caseTitles, copy)

  const cases =
    casesResult.error || casesResult.data === null
      ? null
      : (casesResult.data ?? []).map((item) => ({
          id: item.id,
          title: item.title,
          status: item.status,
          createdAt: item.createdAt,
          // Business cases are provisioned under the generic `general` module
          // (see business-consultant/case-provisioning.ts); every named module is
          // a personal one.
          scope: item.module === "general" ? ("business" as const) : ("personal" as const),
        }))

  const runs =
    runsResult.error || runsResult.data === null
      ? null
      : (runsResult.data ?? []).map((run) => ({ id: run.id, objective: run.objective, status: run.status, createdAt: run.createdAt }))

  // A run waiting for a human decision is an approval the owner must act on.
  const approvals =
    runsResult.error || runsResult.data === null
      ? null
      : (runsResult.data ?? [])
          .filter((run) => run.status === "awaiting_approval")
          .map((run) => ({ id: run.id, summary: run.objective, runId: run.id, requestedAt: run.createdAt }))

  const awaitingApprovalCount = runSummary.data ? runSummary.data.byStatus.awaiting_approval ?? 0 : null

  const input: ControlTowerInput = {
    locale,
    firstName: user.user_metadata?.first_name ?? null,
    businessProfile: businessResult.error ? null : businessResult.data ? { businessName: businessResult.data.business_name, industry: businessResult.data.industry } : null,
    cases,
    deadlines: deadlinesResult.error
      ? (workerDeadlines.length + letterDeadlines.length > 0 ? sortDeadlines([...letterDeadlines, ...workerDeadlines]) : null)
      : sortDeadlines([
          ...(deadlinesResult.data ?? []).map((item) => ({ id: item.id, title: item.title, dueAt: item.due_at, status: item.status, source: "reminder" as const })),
          ...letterDeadlines,
          ...workerDeadlines,
        ]),
    documents: documentsResult.error
      ? (caseLetters.length > 0 ? caseLetters : null)
      : [
          ...(documentsResult.data ?? []).map((item) => ({ id: item.id, filename: item.original_filename, processingStatus: item.processing_status, createdAt: item.created_at, kind: "upload" as const })),
          ...caseLetters,
        ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    contracts,
    notifications,
    history,
    showWelcomeDesk: (memberships?.length ?? 0) > 0 || welcomeDeskState.hasCases,
    runs,
    approvals,
    nextActions: nextActionsResult,
    awaitingApprovalCount,
  }

  return <ControlTower model={buildControlTower(input)} agentEnabled={isAgentCoreEnabled()} />
}
