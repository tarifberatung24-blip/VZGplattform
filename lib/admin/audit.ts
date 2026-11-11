import "server-only"
import type { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"

export type AdminDb = NonNullable<ReturnType<typeof createJourneyDb>>

/**
 * Every admin look at customer data leaves a row in `audit_events`.
 * Best effort: a failed write is logged, never thrown — an audit hiccup must not
 * take down the page the admin is trying to read.
 */
export async function recordAdminAudit(
  db: AdminDb,
  admin: AdminIdentity,
  action: string,
  metadata: Record<string, unknown>,
) {
  const { error } = await db.from("audit_events").insert({ actor_id: admin.id, case_id: null, action, metadata })
  if (error) console.error(`[audit] failed to record ${action}: ${error.message}`)
}
