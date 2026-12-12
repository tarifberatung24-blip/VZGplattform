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

async function loadWelcomeDeskNextActions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  now: string,
): Promise<NextAction[] | null> {
  const memberships = await loadWelcomeDeskMemberships(supabase, userId)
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

  const [casesResult, deadlinesResult, documentsResult, businessResult, runsResult, runSummary, nextActionsResult] = await Promise.all([
    engine.repository ? engine.repository.listMine(100) : Promise.resolve({ data: null, error: null }),
    supabase.from("deadlines").select("id,title,due_at,status").eq("user_id", user.id).order("due_at", { ascending: true, nullsFirst: false }).limit(20),
    supabase.from("documents").select("id,original_filename,processing_status,created_at").eq("household_id", householdId).order("created_at", { ascending: false }).limit(20),
    // The business profile lives in its own migration; when it is absent the
    // query errors and the section is reported unavailable, not empty.
    supabase.from("business_profiles").select("business_name,industry").eq("owner_id", user.id).maybeSingle(),
    runsContext.service ? runsContext.service.runs.listRuns({ limit: 20 }) : Promise.resolve({ data: null, error: null }),
    runsContext.service ? runsContext.service.runs.summarizeRuns() : Promise.resolve({ data: null, error: null }),
    loadWelcomeDeskNextActions(supabase, user.id, new Date().toISOString()),
  ])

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
    deadlines: deadlinesResult.error ? null : (deadlinesResult.data ?? []).map((item) => ({ id: item.id, title: item.title, dueAt: item.due_at, status: item.status })),
    documents: documentsResult.error ? null : (documentsResult.data ?? []).map((item) => ({ id: item.id, filename: item.original_filename, processingStatus: item.processing_status, createdAt: item.created_at })),
    runs,
    approvals,
    nextActions: nextActionsResult,
    awaitingApprovalCount,
  }

  return <ControlTower model={buildControlTower(input)} />
}
