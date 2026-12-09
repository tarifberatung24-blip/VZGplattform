import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"
import { joinSourceErrors, normalizeModule, normalizePage, normalizeSeverity, severityEvent, toIsoBound } from "./log-filters"

export const LOG_PAGE_SIZE = 50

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

export type LogFilters = {
  /** ISO date (yyyy-mm-dd) inclusive lower bound. */
  from?: string
  /** ISO date (yyyy-mm-dd) inclusive upper bound. */
  to?: string
  /** Free-text filter against the action (audit) or the event name (product). */
  action?: string
  /** Product-event module (exact match). Admin audit rows have no module and are hidden while it is set. */
  module?: string
  /** `error` | `info` — product-event severity. Admin audit rows are hidden while it is set. */
  severity?: string
  page?: number
}

export type LogsResult = {
  audit: AuditRow[]
  events: ProductEventRow[]
  auditTotal: number
  eventsTotal: number
  page: number
  pageSize: number
  error: string | null
  notConfigured: boolean
}


/**
 * Unified logs: admin actions from `audit_events` and product activity from
 * `product_events`, filtered by date and free text and paged. Metadata is shown
 * as-is (ids and counts), never expanded into case or document content.
 */
export async function loadLogs(admin: AdminIdentity, filters: LogFilters = {}): Promise<LogsResult> {
  const page = normalizePage(filters.page)
  const offset = (page - 1) * LOG_PAGE_SIZE
  const from = toIsoBound(filters.from, false)
  const to = toIsoBound(filters.to, true)
  const text = filters.action?.trim()
  const moduleFilter = normalizeModule(filters.module)
  const severity = normalizeSeverity(filters.severity)
  // Audit rows carry neither module nor severity, so those filters scope the view to product events.
  const auditApplies = !moduleFilter && !severity

  const db = createJourneyDb()
  if (!db) {
    return { audit: [], events: [], auditTotal: 0, eventsTotal: 0, page, pageSize: LOG_PAGE_SIZE, error: null, notConfigured: true }
  }

  let auditQuery = db
    .from("audit_events")
    .select("id,actor_id,action,case_id,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
  if (from) auditQuery = auditQuery.gte("created_at", from)
  if (to) auditQuery = auditQuery.lte("created_at", to)
  if (text) auditQuery = auditQuery.ilike("action", `%${text}%`)
  auditQuery = auditQuery.range(offset, offset + LOG_PAGE_SIZE - 1)

  let eventsQuery = db
    .from("product_events")
    .select("id,user_id,event,module,step,code,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
  if (from) eventsQuery = eventsQuery.gte("created_at", from)
  if (to) eventsQuery = eventsQuery.lte("created_at", to)
  if (text) eventsQuery = eventsQuery.ilike("event", `%${text}%`)
  if (moduleFilter) eventsQuery = eventsQuery.eq("module", moduleFilter)
  if (severity) eventsQuery = eventsQuery.eq("event", severityEvent(severity))
  eventsQuery = eventsQuery.range(offset, offset + LOG_PAGE_SIZE - 1)

  const empty = { data: [] as never[], count: 0, error: null }
  const [auditResult, eventsResult] = await Promise.all([auditApplies ? auditQuery : Promise.resolve(empty), eventsQuery])

  await recordAdminAudit(db, admin, "admin.view_logs", {
    audit: (auditResult.data ?? []).length,
    events: (eventsResult.data ?? []).length,
    page,
  })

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

  return {
    audit,
    events,
    auditTotal: auditResult.count ?? audit.length,
    eventsTotal: eventsResult.count ?? events.length,
    page,
    pageSize: LOG_PAGE_SIZE,
    error: joinSourceErrors({ audit_events: auditResult.error, product_events: eventsResult.error }),
    notConfigured: false,
  }
}
