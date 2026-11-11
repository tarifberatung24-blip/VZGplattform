import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

const LIMIT = 100

export type AuditRow = {
  id: string
  actorId: string | null
  action: string
  caseId: string | null
  createdAt: string
}

export type ProductEventRow = {
  id: number
  userId: string | null
  event: string
  module: string
  step: string | null
  code: string | null
  createdAt: string
}

export type LogsResult = { audit: AuditRow[]; events: ProductEventRow[]; error: string | null }

/**
 * Unified logs: admin actions from `audit_events` and product activity from
 * `product_events`. Metadata is shown as-is (ids and counts), never expanded into
 * case or document content.
 */
export async function loadLogs(admin: AdminIdentity): Promise<LogsResult> {
  const db = createJourneyDb()
  if (!db) return { audit: [], events: [], error: null }

  const [auditResult, eventsResult] = await Promise.all([
    db.from("audit_events").select("id,actor_id,action,case_id,created_at").order("created_at", { ascending: false }).limit(LIMIT),
    db.from("product_events").select("id,user_id,event,module,step,code,created_at").order("created_at", { ascending: false }).limit(LIMIT),
  ])

  await recordAdminAudit(db, admin, "admin.view_logs", { audit: (auditResult.data ?? []).length, events: (eventsResult.data ?? []).length })

  const audit: AuditRow[] = (auditResult.data ?? []).map((row) => ({
    id: row.id,
    actorId: row.actor_id,
    action: row.action,
    caseId: row.case_id,
    createdAt: row.created_at,
  }))
  const events: ProductEventRow[] = (eventsResult.data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    event: row.event,
    module: row.module,
    step: row.step,
    code: row.code,
    createdAt: row.created_at,
  }))

  return { audit, events, error: auditResult.error?.message ?? eventsResult.error?.message ?? null }
}
