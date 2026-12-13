import "server-only"

import type { WelcomeDeskSupabaseClient } from "./server-access"
import { isReadConfirmTopic } from "./training"
import { buildComplianceCounts, type ComplianceCounts } from "./compliance"

/**
 * Staff: compliance counts per worker case of the given organizations. Every
 * read goes through the staff's own client, so RLS keeps it to their tenants.
 * A table that is not there yet (migration pending) counts as empty.
 */
export async function loadComplianceCounts(supabase: WelcomeDeskSupabaseClient, organizationIds: string[]): Promise<{ ok: true; counts: Record<string, ComplianceCounts> } | { ok: false }> {
  if (organizationIds.length === 0) return { ok: true, counts: {} }
  const [assignments, trainings, receipts, deadlines] = await Promise.all([
    supabase.from("welcome_desk_training_assignments").select("case_id, training_id, status, due_date").in("organization_id", organizationIds).limit(10000),
    supabase.from("welcome_desk_trainings").select("id, topic, status").in("organization_id", organizationIds).limit(2000),
    supabase.from("welcome_desk_shared_documents").select("case_id, requires_ack, acknowledged_at").in("organization_id", organizationIds).limit(10000),
    supabase.from("welcome_desk_worker_deadlines").select("case_id, due_date, status").in("organization_id", organizationIds).limit(10000),
  ])
  const missing = (error: { code?: string; message?: string } | null) => Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist/i.test(error.message ?? "")))
  for (const result of [assignments, trainings, receipts, deadlines]) {
    if (result.error && !missing(result.error)) return { ok: false }
  }
  const trainingRows = (trainings.data ?? []) as Array<{ id: string; topic: string; status: string }>
  const readConfirm = new Set(trainingRows.filter((row) => isReadConfirmTopic(row.topic)).map((row) => row.id))
  const archived = new Set(trainingRows.filter((row) => row.status === "archived").map((row) => row.id))
  const counts = buildComplianceCounts({
    assignments: ((assignments.data ?? []) as Array<{ case_id: string; training_id: string; status: "open" | "passed" | "failed"; due_date: string | null }>)
      .filter((row) => !archived.has(row.training_id) || row.status === "passed")
      .map((row) => ({ caseId: row.case_id, status: row.status, dueDate: row.due_date, readConfirm: readConfirm.has(row.training_id) })),
    receipts: ((receipts.data ?? []) as Array<{ case_id: string; requires_ack: boolean; acknowledged_at: string | null }>).map((row) => ({ caseId: row.case_id, requiresAck: row.requires_ack, acknowledgedAt: row.acknowledged_at })),
    deadlines: ((deadlines.data ?? []) as Array<{ case_id: string; due_date: string; status: "open" | "done" | "dismissed" }>).map((row) => ({ caseId: row.case_id, dueDate: row.due_date, status: row.status })),
  })
  return { ok: true, counts: Object.fromEntries(counts) }
}
