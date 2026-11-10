import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

const WINDOW_DAYS = 30
const DAY_MS = 86_400_000

export type OverviewCounts = {
  users: number
  newUsers: number
  cases: number
  casesWithOwner: number
  casesByStatus: Record<string, number>
  agentRuns: number
  agentRunsByStatus: Record<string, number>
  awaitingApproval: number
  errors: number
  consentsGranted: number
}

export type OverviewResult = { counts: OverviewCounts | null; error: string | null }

const EMPTY: OverviewCounts = {
  users: 0,
  newUsers: 0,
  cases: 0,
  casesWithOwner: 0,
  casesByStatus: {},
  agentRuns: 0,
  agentRunsByStatus: {},
  awaitingApproval: 0,
  errors: 0,
  consentsGranted: 0,
}

/**
 * The Overview KPI loader.
 *
 * Every number is a count read through the service-role client, because RLS is
 * strictly owner-scoped and a global view is the whole point of an admin console.
 * No row content is read: statuses and owner ids only, tallied here.
 */
export async function loadOverview(admin: AdminIdentity, now = new Date()): Promise<OverviewResult> {
  const db = createJourneyDb()
  if (!db) return { counts: null, error: null }

  const since = new Date(now.getTime() - WINDOW_DAYS * DAY_MS).toISOString()
  const [usersResult, casesResult, runsResult, errorsResult, consentsResult] = await Promise.all([
    db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    db.from("cases").select("owner_id,horizon_status"),
    db.from("agent_runs").select("status"),
    db.from("product_events").select("id", { count: "exact", head: true }).eq("event", "client_error").gte("created_at", since),
    db.from("user_consents").select("purpose,granted").eq("granted", true),
  ])

  const users = usersResult.data?.users ?? []
  const newUsers = users.filter((user) => Date.parse(user.created_at) >= now.getTime() - WINDOW_DAYS * DAY_MS).length

  const casesByStatus: Record<string, number> = {}
  const owners = new Set<string>()
  for (const row of casesResult.data ?? []) {
    const key = row.horizon_status ?? "unset"
    casesByStatus[key] = (casesByStatus[key] ?? 0) + 1
    if (row.owner_id) owners.add(row.owner_id)
  }

  const agentRunsByStatus: Record<string, number> = {}
  let awaitingApproval = 0
  for (const row of runsResult.data ?? []) {
    const key = row.status ?? "unknown"
    agentRunsByStatus[key] = (agentRunsByStatus[key] ?? 0) + 1
    if (key === "awaiting_approval" || key === "paused") awaitingApproval += 1
  }

  await recordAdminAudit(db, admin, "admin.view_overview", { users: users.length })

  const error =
    usersResult.error?.message ??
    casesResult.error?.message ??
    runsResult.error?.message ??
    errorsResult.error?.message ??
    consentsResult.error?.message ??
    null

  const counts: OverviewCounts = {
    ...EMPTY,
    users: users.length,
    newUsers,
    cases: (casesResult.data ?? []).length,
    casesWithOwner: owners.size,
    casesByStatus,
    agentRuns: (runsResult.data ?? []).length,
    agentRunsByStatus,
    awaitingApproval,
    errors: errorsResult.count ?? 0,
    consentsGranted: (consentsResult.data ?? []).length,
  }
  return { counts, error }
}
