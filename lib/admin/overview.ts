import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"
import { tallyStatuses } from "./overview-tally"

const WINDOW_DAYS = 30
const DAY_MS = 86_400_000
/** Safety cap for the auth user walk (USERS_PAGE_SIZE × MAX_USER_PAGES users). */
const USERS_PAGE_SIZE = 1000
const MAX_USER_PAGES = 20

/**
 * Overview KPIs. A `null` value means the source could not be read — it is shown as
 * "unavailable", never silently converted into a zero.
 */
export type OverviewCounts = {
  users: number | null
  newUsers: number | null
  cases: number | null
  casesWithOwner: number | null
  casesByStatus: Record<string, number> | null
  agentRuns: number | null
  agentRunsByStatus: Record<string, number> | null
  awaitingApproval: number | null
  errors: number | null
  consentsGranted: number | null
}

export type OverviewSource = "users" | "cases" | "agent_runs" | "product_events" | "user_consents"

export type OverviewResult = {
  counts: OverviewCounts | null
  /** Human-readable summary of failed sources, or null when every source loaded. */
  error: string | null
  failedSources: OverviewSource[]
  /** ISO timestamp of when the numbers were read. */
  generatedAt: string
}

type AuthUser = { created_at: string }
type UsersPage = { data: { users: AuthUser[] } | null; error: { message: string } | null }

async function listAllUsers(
  listUsers: (args: { page: number; perPage: number }) => Promise<UsersPage>,
): Promise<{ users: AuthUser[] | null; error: string | null }> {
  const users: AuthUser[] = []
  for (let page = 1; page <= MAX_USER_PAGES; page += 1) {
    const { data, error } = await listUsers({ page, perPage: USERS_PAGE_SIZE })
    if (error) return { users: null, error: error.message }
    const batch = data?.users ?? []
    users.push(...batch)
    if (batch.length < USERS_PAGE_SIZE) break
  }
  return { users, error: null }
}

/**
 * The Overview KPI loader.
 *
 * Every number is read through the service-role client on the server, because RLS is
 * strictly owner-scoped and a global view is the whole point of an admin console.
 * No row content is read: statuses and owner ids only, tallied here.
 */
export async function loadOverview(admin: AdminIdentity, now = new Date()): Promise<OverviewResult> {
  const generatedAt = now.toISOString()
  const db = createJourneyDb()
  if (!db) return { counts: null, error: null, failedSources: [], generatedAt }

  const sinceMs = now.getTime() - WINDOW_DAYS * DAY_MS
  const since = new Date(sinceMs).toISOString()
  const [usersResult, casesResult, runsResult, errorsResult, consentsResult] = await Promise.all([
    listAllUsers((args) => db.auth.admin.listUsers(args) as unknown as Promise<UsersPage>),
    db.from("cases").select("owner_id,horizon_status", { count: "exact" }).range(0, 9999),
    db.from("agent_runs").select("status", { count: "exact" }).range(0, 9999),
    db.from("product_events").select("id", { count: "exact", head: true }).eq("event", "client_error").gte("created_at", since),
    db.from("user_consents").select("id", { count: "exact", head: true }).eq("granted", true),
  ])

  const failures: Array<[OverviewSource, string]> = []
  if (usersResult.error) failures.push(["users", usersResult.error])
  if (casesResult.error) failures.push(["cases", casesResult.error.message])
  if (runsResult.error) failures.push(["agent_runs", runsResult.error.message])
  if (errorsResult.error) failures.push(["product_events", errorsResult.error.message])
  if (consentsResult.error) failures.push(["user_consents", consentsResult.error.message])

  const users = usersResult.users
  const cases = casesResult.error
    ? null
    : tallyStatuses(casesResult.data ?? [], (row) => row.horizon_status ?? "unset", (row) => row.owner_id)
  const runs = runsResult.error ? null : tallyStatuses(runsResult.data ?? [], (row) => row.status ?? "unknown")

  await recordAdminAudit(db, admin, "admin.view_overview", { users: users?.length ?? null })

  const counts: OverviewCounts = {
    users: users ? users.length : null,
    newUsers: users ? users.filter((user) => Date.parse(user.created_at) >= sinceMs).length : null,
    cases: cases ? (casesResult.count ?? cases.total) : null,
    casesWithOwner: cases ? cases.owners : null,
    casesByStatus: cases ? cases.byStatus : null,
    agentRuns: runs ? (runsResult.count ?? runs.total) : null,
    agentRunsByStatus: runs ? runs.byStatus : null,
    awaitingApproval: runs ? (runs.byStatus.awaiting_approval ?? 0) + (runs.byStatus.paused ?? 0) : null,
    errors: errorsResult.error ? null : (errorsResult.count ?? null),
    consentsGranted: consentsResult.error ? null : (consentsResult.count ?? null),
  }
  const error = failures.length ? failures.map(([source, message]) => `${source}: ${message}`).join("; ") : null
  return { counts, error, failedSources: failures.map(([source]) => source), generatedAt }
}
