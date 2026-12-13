import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { createCaseEngine } from "@/lib/horizon/case"
import {
  isChecklistStatus,
  isChecklistStepKey,
  normalizeChecklistState,
  persistableChecklistState,
  summarizeChecklist,
  type ChecklistItemState,
  type ChecklistStatus,
  type ChecklistStepKey,
} from "@/lib/welcome-desk/checklist"
import { buildEmployerCase, isCompleteIntake, type WorkerIntake } from "@/lib/welcome-desk/employer-case"
import { isWelcomeDeskStaffRole } from "@/lib/welcome-desk/access"
import { authorizeWelcomeDeskCase, loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import {
  WELCOME_DESK_ART9_FACT,
  resolveOrganizationShare,
  stepNeedsArt9,
} from "@/lib/welcome-desk/pilot"
import { issueCaseInvite } from "@/lib/welcome-desk/invite"
import { WELCOME_DESK_MODULE, isWelcomeDeskScope, withModuleColumn } from "@/lib/welcome-desk/case-module"
import { parseChecklistMetaPatch } from "@/lib/welcome-desk/payroll"
import { columnMissing, listAssignableStaff } from "@/lib/welcome-desk/payroll-server"

export const runtime = "nodejs"

/**
 * The Welcome Desk checklist API: one worker is one case, and this route keeps
 * that case's onboarding steps.
 *
 * - `POST`  creates a worker case (through the canonical owner-scoped case
 *           engine) and its fresh six-step checklist.
 * - `GET`   returns one case's checklist, always normalized to the full six
 *           steps in canonical order, with a progress summary.
 * - `PATCH` moves one step's status (and optional note), and/or sets its due
 *           date and responsible staff member (`dueDate`, `assigneeId`).
 *
 * Existing private cases stay owner-scoped. Shared agency cases are authorized
 * through organization membership and the checklist table's case-based RLS.
 */

/** Cases per checklist read: at most 7 steps each keeps a batch far below the 1,000-row API cap. */
const CHECKLIST_CASE_BATCH = 100

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A missing table means "not applied yet", not an error to surface. */
function unavailable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")
}

type StoredRow = { case_id: string; step_key: string; status: string; note: string | null }
type StoredMetaRow = StoredRow & { due_date?: string | null; assignee_id?: string | null }

function toItems(rows: readonly StoredRow[]): ChecklistItemState[] {
  return rows.map((row) => ({
    key: row.step_key as ChecklistStepKey,
    status: (isChecklistStatus(row.status) ? row.status : "todo") as ChecklistStatus,
    note: row.note,
  }))
}

async function rememberInvite(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  caseId: string,
): Promise<string | null> {
  // The invite store and its legacy fact mirror need the service role before the
  // invite migration is applied; the user client is the post-migration fallback.
  const client = createAdminClient() ?? supabase
  const invite = await issueCaseInvite(client, { ownerId: userId, caseId })
  return invite?.invitePath ?? null
}

/** Creates a worker case and its checklist. */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`welcome-desk-intake:${user.id}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const raw = (await request.json().catch(() => null)) as (Partial<WorkerIntake> & { organizationId?: unknown }) | null
  const requestedOrg = raw && typeof raw.organizationId === "string" && raw.organizationId.length > 0 ? raw.organizationId : null
  if (!raw || !isCompleteIntake(raw)) return NextResponse.json({ code: "WELCOME_DESK_INTAKE_INVALID" }, { status: 400 })
  if (requestedOrg && !UUID.test(requestedOrg)) return NextResponse.json({ code: "WELCOME_DESK_ORG_INVALID" }, { status: 400 })

  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) {
    return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  }
  const share = resolveOrganizationShare({ requestedId: requestedOrg, memberships })
  if (share.error === "ORGANIZATION_REQUIRED") {
    return NextResponse.json({ code: "WELCOME_DESK_ORGANIZATION_REQUIRED" }, { status: 400 })
  }
  if (share.error) return NextResponse.json({ code: "WELCOME_DESK_ORG_FORBIDDEN" }, { status: 403 })

  const engine = await createCaseEngine()
  if (!engine.configured) return NextResponse.json({ code: "WELCOME_DESK_NOT_CONFIGURED" }, { status: 503 })
  if (!engine.repository) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const { caseInput, checklist } = buildEmployerCase(raw)
  const created = await engine.repository.createCase({ ...caseInput, organizationId: share.organizationId })
  if (created.error || !created.data) return NextResponse.json({ code: "WELCOME_DESK_CASE_FAILED" }, { status: 503 })

  const caseId = created.data.id
  const invitePath = await rememberInvite(supabase, user.id, caseId)
  const rows = persistableChecklistState(checklist).map((item) => ({
    owner_id: user.id,
    case_id: caseId,
    step_key: item.key,
    status: item.status,
    worker_language: raw.language,
    updated_by: user.id,
  }))
  const { error } = await supabase.from("welcome_desk_checklist_items").insert(rows)
  if (error) {
    // The case exists; a missing checklist table must not fail the intake. The
    // checklist is derivable from the case, so report it as not saved.
    if (unavailable(error)) {
      return NextResponse.json({
        available: false,
        caseId,
        checklist,
        progress: summarizeChecklist(checklist),
        organizationId: created.data.organizationId ?? null,
        invitePath,
      }, { status: 201 })
    }
    return NextResponse.json({ code: "WELCOME_DESK_CHECKLIST_FAILED", caseId }, { status: 503 })
  }
  return NextResponse.json({
    available: true,
    caseId,
    checklist,
    progress: summarizeChecklist(checklist),
    organizationId: created.data.organizationId ?? null,
    invitePath,
  }, { status: 201 })
}

type SiteCase = {
  id: string
  title: string
  institution: string | null
  organizationId: string | null
  language: string
  ownerId: string
}

type RawCase = {
  id: string
  title: string
  institution: string | null
  conversation_locale: string | null
  owner_id: string
  horizon_module: string | null
  organization_id?: string | null
  module?: string | null
}

function toSiteCase(row: RawCase): SiteCase {
  return {
    id: row.id,
    title: row.title,
    institution: row.institution,
    organizationId: row.organization_id ?? null,
    language: row.conversation_locale ?? "bg",
    ownerId: row.owner_id,
  }
}

function isWelcomeDeskCaseRow(row: RawCase): boolean {
  return row.horizon_module === "unterlagen_erklaeren" && isWelcomeDeskScope(row)
}

/** Reads one case's checklist, or the employer's site when no case id is given. */
export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const caseId = new URL(request.url).searchParams.get("caseId")
  if (!caseId) {
    const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
    if (memberships === null) {
      return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
    }
    const staffMemberships = memberships.filter((row) => isWelcomeDeskStaffRole(row.role))
    if (staffMemberships.length === 0) {
      return NextResponse.json({ code: "WELCOME_DESK_AGENCY_ACCESS_REQUIRED" }, { status: 403 })
    }
    const organizationIds = staffMemberships.map((row) => row.organizationId)
    const sharedCases = await withModuleColumn<RawCase[]>((hasModule) => {
      const query = supabase
        .from("cases")
        .select(hasModule
          ? "id, title, institution, organization_id, conversation_locale, owner_id, horizon_module, module"
          : "id, title, institution, organization_id, conversation_locale, owner_id, horizon_module")
        .in("organization_id", organizationIds)
        .eq("horizon_module", "unterlagen_erklaeren")
      // `cases.module` is the scope once it exists (audit L8); the title prefix only before that.
      return (hasModule ? query.eq("module", WELCOME_DESK_MODULE) : query.like("title", "Welcome Desk ·%")) as unknown as PromiseLike<{ data: RawCase[] | null; error: { code?: string | null; message?: string | null } | null }>
    })
    if (sharedCases.error) {
      return NextResponse.json({ code: "WELCOME_DESK_CHECKLIST_UNAVAILABLE" }, { status: 503 })
    }
    const listed = ((sharedCases.data ?? []) as RawCase[])
      .filter(isWelcomeDeskCaseRow)
      .map(toSiteCase)
    const ids = listed.map((row) => row.id)
    // Due date and assignee feed the readiness board and the task list; before
    // their migration the columns are absent and the list falls back to status only.
    // Cases are read in batches so no response reaches the API row cap (1,000):
    // a truncated read would show finished steps as open and drop deadlines.
    type RowsResult = { data: StoredMetaRow[] | null; error: { code?: string; message?: string } | null }
    const readRows = async (columns: string): Promise<RowsResult> => {
      const data: StoredMetaRow[] = []
      for (let start = 0; start < ids.length; start += CHECKLIST_CASE_BATCH) {
        const batch = await (supabase
          .from("welcome_desk_checklist_items")
          .select(columns)
          .in("case_id", ids.slice(start, start + CHECKLIST_CASE_BATCH)) as unknown as PromiseLike<RowsResult>)
        if (batch.error) return { data: null, error: batch.error }
        data.push(...(batch.data ?? []))
      }
      return { data, error: null }
    }
    let stored: RowsResult = { data: [], error: null }
    if (ids.length > 0) {
      stored = await readRows("case_id,step_key,status,note,due_date,assignee_id")
      if (stored.error && columnMissing(stored.error)) stored = await readRows("case_id,step_key,status,note")
    }
    const tableMissing = Boolean(stored.error && unavailable(stored.error))
    const rows = tableMissing ? [] : ((stored.data ?? []) as StoredMetaRow[])
    const cases = listed.map((row) => {
      const caseRows = rows.filter((item) => item.case_id === row.id)
      const items = toItems(caseRows)
      const meta = new Map(caseRows.map((item) => [item.step_key, item]))
      const checklist = normalizeChecklistState(items).map((step) => ({
        ...step,
        dueDate: meta.get(step.key)?.due_date ?? null,
        assigneeId: meta.get(step.key)?.assignee_id ?? null,
      }))
      return { ...row, owned: row.ownerId === user.id, checklist, progress: summarizeChecklist(checklist), checklistSaved: !tableMissing && items.length > 0 }
    })
    return NextResponse.json({
      available: !tableMissing,
      organizations: staffMemberships,
      viewerId: user.id,
      cases,
    }, { status: 200, headers: { "Cache-Control": "no-store" } })
  }
  if (!UUID.test(caseId)) return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  const authorization = await authorizeWelcomeDeskCase(supabase, user.id, caseId)
  if (authorization.kind === "unavailable") {
    return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  }
  if (authorization.kind !== "allowed") {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
  }

  const { data, error } = await supabase
    .from("welcome_desk_checklist_items")
    .select("case_id,step_key,status,note")
    .eq("case_id", caseId)
  if (error) {
    if (unavailable(error)) {
      return NextResponse.json({ available: false, checklist: normalizeChecklistState([]) }, { status: 200 })
    }
    return NextResponse.json({ code: "WELCOME_DESK_CHECKLIST_UNAVAILABLE" }, { status: 503 })
  }

  const checklist = normalizeChecklistState(toItems((data ?? []) as StoredRow[]))
  return NextResponse.json(
    { available: true, caseId, checklist, progress: summarizeChecklist(checklist) },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  )
}

/** Moves one step's status. */
export async function PATCH(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const body = raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as { caseId?: unknown; stepKey?: unknown; status?: unknown; note?: unknown })
    : null
  if (typeof body?.caseId !== "string" || !UUID.test(body.caseId)) {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  }
  const meta = parseChecklistMetaPatch(raw as Record<string, unknown>)
  if (meta === null) return NextResponse.json({ code: "WELCOME_DESK_STEP_META_INVALID" }, { status: 400 })
  const hasMeta = "dueDate" in meta || "assigneeId" in meta
  const hasStatus = body.status !== undefined
  if (!isChecklistStepKey(body.stepKey) || (hasStatus && !isChecklistStatus(body.status)) || (!hasStatus && !hasMeta)) {
    return NextResponse.json({ code: "WELCOME_DESK_STEP_INVALID" }, { status: 400 })
  }
  const authorization = await authorizeWelcomeDeskCase(supabase, user.id, body.caseId)
  if (authorization.kind === "unavailable") {
    return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  }
  if (authorization.kind !== "allowed") {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
  }
  const note = typeof body.note === "string" ? body.note.slice(0, 500) : null

  if (meta.assigneeId) {
    // Only staff of the case organization (or the owner of a private case) may
    // own a step. The database trigger enforces the same rule for direct writes.
    const staff = await listAssignableStaff(supabase, authorization.caseRecord)
    if (!staff.some((row) => row.userId === meta.assigneeId)) {
      return NextResponse.json({ code: "WELCOME_DESK_ASSIGNEE_INVALID" }, { status: 400 })
    }
  }

  if (hasStatus && stepNeedsArt9(body.stepKey) && (body.status === "done" || body.status === "in_progress")) {
    // The consent fact belongs to the case owner. A manager in the same
    // organization may not be that owner, so read through the service role,
    // scoped by the case id already authorized above. The DB trigger enforces
    // the same rule for direct writes.
    const consent = await (createAdminClient() ?? supabase)
      .from("extracted_facts")
      .select("id")
      .eq("owner_id", authorization.caseRecord.owner_id)
      .eq("case_id", body.caseId)
      .eq("key", WELCOME_DESK_ART9_FACT)
      .limit(1)
    if (consent.error || !consent.data || consent.data.length === 0) {
      return NextResponse.json({ code: "ART9_CONSENT_REQUIRED" }, { status: 409 })
    }
  }

  const { error } = await supabase
    .from("welcome_desk_checklist_items")
    .update({
      // A status change without a `note` field keeps the existing note (audit L1).
      ...(hasStatus ? { status: body.status, ...(typeof body.note === "string" ? { note } : {}) } : {}),
      ...("dueDate" in meta ? { due_date: meta.dueDate } : {}),
      ...("assigneeId" in meta ? { assignee_id: meta.assigneeId } : {}),
      updated_by: user.id,
    })
    .eq("owner_id", authorization.caseRecord.owner_id)
    .eq("case_id", body.caseId)
    .eq("step_key", body.stepKey)
  if (error) {
    if (unavailable(error)) return NextResponse.json({ available: false }, { status: 200 })
    if (hasMeta && columnMissing(error)) return NextResponse.json({ code: "WELCOME_DESK_STEP_META_UNAVAILABLE" }, { status: 503 })
    if (meta.assigneeId && error.code === "23514") return NextResponse.json({ code: "WELCOME_DESK_ASSIGNEE_INVALID" }, { status: 400 })
    return NextResponse.json({ code: "WELCOME_DESK_UPDATE_FAILED" }, { status: 503 })
  }

  const { data } = await supabase
    .from("welcome_desk_checklist_items")
    .select("case_id,step_key,status,note")
    .eq("case_id", body.caseId)
  const checklist = normalizeChecklistState(toItems((data ?? []) as StoredRow[]))
  return NextResponse.json({ available: true, caseId: body.caseId, checklist, progress: summarizeChecklist(checklist) }, { status: 200 })
}
