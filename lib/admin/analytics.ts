import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

const WINDOW_DAYS = 30
const DAY_MS = 86_400_000
const LIMIT = 5000

export type AnalyticsResult = {
  eventsByKind: Record<string, number>
  byModule: Record<string, number>
  errorsByCode: Record<string, number>
  byDay: Record<string, number>
  uniqueUsers: number
  total: number
  error: string | null
  notConfigured: boolean
}

/**
 * Product-event aggregates over the last 30 days. Only the event name, module, step
 * code and timestamp are read; `user_id` is counted as a distinct value and never
 * listed, so no activity is attributed to a named person on this screen.
 */
export async function loadAnalytics(admin: AdminIdentity, now = new Date()): Promise<AnalyticsResult> {
  const db = createJourneyDb()
  if (!db) {
    return { eventsByKind: {}, byModule: {}, errorsByCode: {}, byDay: {}, uniqueUsers: 0, total: 0, error: null, notConfigured: true }
  }

  const since = new Date(now.getTime() - WINDOW_DAYS * DAY_MS).toISOString()
  const { data, error } = await db
    .from("product_events")
    .select("user_id,event,module,code,created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(LIMIT)

  const eventsByKind: Record<string, number> = {}
  const byModule: Record<string, number> = {}
  const errorsByCode: Record<string, number> = {}
  const byDay: Record<string, number> = {}
  const users = new Set<string>()
  for (const row of data ?? []) {
    eventsByKind[row.event] = (eventsByKind[row.event] ?? 0) + 1
    byModule[row.module] = (byModule[row.module] ?? 0) + 1
    if (row.event === "client_error") {
      const code = row.code ?? "unknown"
      errorsByCode[code] = (errorsByCode[code] ?? 0) + 1
    }
    const day = row.created_at.slice(0, 10)
    byDay[day] = (byDay[day] ?? 0) + 1
    if (row.user_id) users.add(row.user_id)
  }

  await recordAdminAudit(db, admin, "admin.view_analytics", { events: (data ?? []).length })

  return {
    eventsByKind,
    byModule,
    errorsByCode,
    byDay,
    uniqueUsers: users.size,
    total: (data ?? []).length,
    error: error?.message ?? null,
    notConfigured: false,
  }
}
