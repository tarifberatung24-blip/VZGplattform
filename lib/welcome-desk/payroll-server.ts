import "server-only"

import { createAdminClient } from "@/lib/office/supabase/admin"
import { checklistStep, normalizeChecklistState, isChecklistStatus, type ChecklistStatus, type ChecklistStepKey } from "./checklist"
import { isWelcomeDeskStaffRole, mayPerformWelcomeDeskAction, type WelcomeDeskCaseAccess } from "./access"
import { authorizeWelcomeDeskCase, type WelcomeDeskSupabaseClient } from "./server-access"
import { PAYROLL_HANDOFF_FACT_KEY, berlinToday, derivePayrollReadiness, isStepOverdue, type PayrollReadiness } from "./payroll"

/**
 * Server reads for the payroll handoff: checklist with due date and assignee,
 * the staff who may be assigned, and the one-time handoff record. Shared by the
 * API route and the printable summary page so both show the same facts.
 */

export type AssignableStaff = { userId: string; role: string; displayName: string }

export type PayrollStepView = {
  key: ChecklistStepKey
  status: ChecklistStatus
  note: string | null
  dueDate: string | null
  assigneeId: string | null
  updatedAt: string | null
  overdue: boolean
  documents: readonly string[]
}

export type PayrollHandoffRecord = { handedOffAt: string; handedOffBy: string; handedOffByName: string }

export type PayrollSummary = {
  caseId: string
  title: string
  institution: string | null
  startDate: string | null
  organizationId: string | null
  /** False until the due-date/assignee migration is applied; the rest still works. */
  metaAvailable: boolean
  steps: PayrollStepView[]
  readiness: PayrollReadiness
  staff: AssignableStaff[]
  handoff: PayrollHandoffRecord | null
  mayHandOff: boolean
}

type Row = { step_key: string; status: string; note: string | null; due_date?: string | null; assignee_id?: string | null; updated_at?: string | null }

/** A missing column (migration not yet applied) degrades instead of failing. */
export function columnMissing(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return error.code === "42703" || error.code === "PGRST204" || /column .* does not exist|could not find the .* column/i.test(error.message ?? "")
}

export async function readChecklistRows(
  supabase: WelcomeDeskSupabaseClient,
  caseId: string,
): Promise<{ rows: Row[]; metaAvailable: boolean; error: boolean }> {
  const extended = await supabase
    .from("welcome_desk_checklist_items")
    .select("step_key,status,note,due_date,assignee_id,updated_at")
    .eq("case_id", caseId)
  if (!extended.error) return { rows: (extended.data ?? []) as Row[], metaAvailable: true, error: false }
  if (!columnMissing(extended.error)) return { rows: [], metaAvailable: false, error: true }
  const legacy = await supabase.from("welcome_desk_checklist_items").select("step_key,status,note,updated_at").eq("case_id", caseId)
  if (legacy.error) return { rows: [], metaAvailable: false, error: true }
  return { rows: (legacy.data ?? []) as Row[], metaAvailable: false, error: false }
}

/**
 * Staff who may own a step: owner/admin/member of the case organization, or the
 * owner alone for a private case. Workers are never assignable. Names come from
 * `profiles.display_name`, read with the service role because profiles are
 * self-readable only; the caller is already authorized for this case.
 */
export async function listAssignableStaff(
  supabase: WelcomeDeskSupabaseClient,
  caseRecord: WelcomeDeskCaseAccess,
): Promise<AssignableStaff[]> {
  const client = createAdminClient() ?? supabase
  let members: Array<{ user_id: string; role: string }>
  if (caseRecord.organization_id === null) {
    members = [{ user_id: caseRecord.owner_id, role: "owner" }]
  } else {
    const { data, error } = await client
      .from("organization_members")
      .select("user_id, role")
      .eq("organization_id", caseRecord.organization_id)
    if (error) return []
    members = ((data ?? []) as Array<{ user_id: string; role: string }>).filter((row) => isWelcomeDeskStaffRole(row.role))
  }
  if (members.length === 0) return []
  const ids = members.map((row) => row.user_id)
  const { data: profiles } = await client.from("profiles").select("id, display_name").in("id", ids)
  const names = new Map(((profiles ?? []) as Array<{ id: string; display_name: string }>).map((row) => [row.id, row.display_name]))
  return members.map((row) => ({ userId: row.user_id, role: row.role, displayName: (names.get(row.user_id) ?? "").trim() }))
}

export async function readPayrollHandoff(
  supabase: WelcomeDeskSupabaseClient,
  caseRecord: WelcomeDeskCaseAccess,
): Promise<{ handedOffAt: string; handedOffBy: string } | null> {
  const { data } = await (createAdminClient() ?? supabase)
    .from("extracted_facts")
    .select("value, created_at")
    .eq("owner_id", caseRecord.owner_id)
    .eq("case_id", caseRecord.id)
    .eq("key", PAYROLL_HANDOFF_FACT_KEY)
    .limit(1)
  const row = (data ?? [])[0] as { value: string; created_at: string } | undefined
  if (!row) return null
  return { handedOffAt: row.created_at, handedOffBy: row.value }
}

export type PayrollSummaryResult =
  | { kind: "ok"; summary: PayrollSummary }
  | { kind: "not_found" }
  | { kind: "unavailable" }

export async function loadPayrollSummary(
  supabase: WelcomeDeskSupabaseClient,
  userId: string,
  caseId: string,
  now: Date = new Date(),
): Promise<PayrollSummaryResult> {
  const authorization = await authorizeWelcomeDeskCase(supabase, userId, caseId)
  if (authorization.kind === "unavailable") return { kind: "unavailable" }
  if (authorization.kind !== "allowed") return { kind: "not_found" }
  const caseRecord = authorization.caseRecord

  const [detail, checklist, staff, handoff] = await Promise.all([
    supabase.from("cases").select("institution, deadline").eq("id", caseId).maybeSingle(),
    readChecklistRows(supabase, caseId),
    listAssignableStaff(supabase, caseRecord),
    readPayrollHandoff(supabase, caseRecord),
  ])
  if (checklist.error) return { kind: "unavailable" }

  const byKey = new Map(checklist.rows.map((row) => [row.step_key, row]))
  const normalized = normalizeChecklistState(
    checklist.rows.map((row) => ({ key: row.step_key as ChecklistStepKey, status: isChecklistStatus(row.status) ? row.status : "todo", note: row.note })),
  )
  const today = berlinToday(now)
  const steps: PayrollStepView[] = normalized.map((item) => {
    const row = byKey.get(item.key)
    const dueDate = row?.due_date ?? null
    return {
      key: item.key,
      status: item.status,
      note: item.note ?? null,
      dueDate,
      assigneeId: row?.assignee_id ?? null,
      updatedAt: row?.updated_at ?? null,
      overdue: isStepOverdue({ status: item.status, dueDate }, today),
      documents: checklistStep(item.key).documents,
    }
  })

  const names = new Map(staff.map((row) => [row.userId, row.displayName]))
  const info = (detail.data ?? null) as { institution: string | null; deadline: string | null } | null
  return {
    kind: "ok",
    summary: {
      caseId,
      title: caseRecord.title,
      institution: info?.institution ?? null,
      startDate: info?.deadline ?? null,
      organizationId: caseRecord.organization_id,
      metaAvailable: checklist.metaAvailable,
      steps,
      readiness: derivePayrollReadiness(normalized),
      staff,
      handoff: handoff ? { ...handoff, handedOffByName: names.get(handoff.handedOffBy) ?? "" } : null,
      mayHandOff: caseRecord.organization_id !== null && mayPerformWelcomeDeskAction(authorization.role ?? "", "payroll_handoff"),
    },
  }
}
