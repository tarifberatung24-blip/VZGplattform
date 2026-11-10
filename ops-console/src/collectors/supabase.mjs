/**
 * Supabase collector — project health, auth users (presence/attendance) and
 * auth events (login attempts, lockouts, MFA).
 *
 * Two credential paths exist and both are tried, because the sandbox has had one
 * work while the other returned 401:
 *   - Management API (`api.supabase.com/v1`), `SUPABASE_MANAGEMENT_TOKEN`
 *   - the same API with `SUPABASE_ACCESS_TOKEN`
 *
 * Presence and security are derived from what Supabase actually stores:
 * `auth.users` (`last_sign_in_at`, `banned_until`, `email_confirmed_at`) and
 * `auth.audit_log_entries` (login, logout, token refresh, MFA). No customer
 * content is read — never a document, a message or a case body.
 *
 * Personal data rule: an email is shown only when the owner has explicitly
 * confirmed it is acceptable to display; otherwise the user is identified by a
 * short id and a masked label. See `PRESENCE_SHOWS_EMAIL`.
 */

import { opsFetch } from "../guard.mjs"

const MGMT = "https://api.supabase.com/v1"

/** Flip to true only if the owner confirms emails may be shown in the console. */
export const PRESENCE_SHOWS_EMAIL = false

function headers(token) {
  return { authorization: `Bearer ${token}`, accept: "application/json" }
}

function unconfigured(reason = "supabase_token_missing") {
  return { configured: false, available: false, reason, findings: [], data: null }
}

function unreachable(reason) {
  return { configured: true, available: false, reason, findings: [], data: null }
}

/** A stable, non-identifying label for a user row. */
export function userLabel(user, { showEmail = PRESENCE_SHOWS_EMAIL } = {}) {
  const email = typeof user.email === "string" ? user.email : null
  if (showEmail && email) return email
  if (email && email.includes("@")) {
    const [name, domain] = email.split("@")
    const head = name.slice(0, 2)
    return `${head}•••@${domain}`
  }
  const id = typeof user.id === "string" ? user.id : ""
  return id ? `user-${id.slice(0, 8)}` : "unknown-user"
}

function minutesSince(iso, now) {
  if (!iso) return null
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return null
  return Math.floor((now.getTime() - time) / 60_000)
}

/**
 * Collect project health and auth data.
 *
 * `now` is injectable so presence windows are deterministic in tests.
 */
export async function collectSupabase(config, now = new Date()) {
  const { token, projectRef } = config.supabase
  if (!token) return unconfigured("supabase_token_missing")

  const projects = await opsFetch(`${MGMT}/projects`, { json: true, headers: headers(token) })
  if (projects.status === 401 || projects.status === 403) {
    return unreachable(`supabase_auth_${projects.status}`)
  }
  if (!projects.ok || !Array.isArray(projects.data)) {
    return unreachable(projects.error || `http_${projects.status}`)
  }

  const project =
    (projectRef && projects.data.find((item) => item.id === projectRef || item.ref === projectRef)) ||
    projects.data[0] ||
    null
  if (!project) return unreachable("supabase_no_project")

  const ref = project.id || project.ref
  const findings = []

  const health = await opsFetch(`${MGMT}/projects/${ref}/health`, { json: true, headers: headers(token) })
  const healthRows = Array.isArray(health.data) ? health.data : []
  const degraded = healthRows.filter((row) => row.status && !["ACTIVE_HEALTHY", "COMING_UP"].includes(row.status))
  for (const row of degraded) {
    findings.push({
      severity: "warning",
      code: "SUPABASE_SERVICE_DEGRADED",
      title: `Supabase услуга: ${row.name || row.service}`,
      detail: `${row.status}${row.error ? ` — ${row.error}` : ""}`,
      href: `https://supabase.com/dashboard/project/${ref}`,
    })
  }

  const usersResult = await opsFetch(`${MGMT}/projects/${ref}/auth/users?per_page=200`, {
    json: true,
    headers: headers(token),
  })
  let users = []
  let usersAvailable = false
  if (usersResult.ok) {
    users = Array.isArray(usersResult.data) ? usersResult.data : usersResult.data?.users || []
    usersAvailable = true
  } else if (usersResult.status === 401 || usersResult.status === 403) {
    findings.push({
      severity: "warning",
      code: "SUPABASE_AUTH_USERS_UNAVAILABLE",
      title: "Списъкът с потребители е недостъпен",
      detail: `Management API върна ${usersResult.status} за auth users.`,
      href: `https://supabase.com/dashboard/project/${ref}/auth/users`,
    })
  }

  const now2 = now
  const onlineWindowMinutes = 15
  const recentWindowMinutes = 24 * 60
  const present = users
    .map((user) => {
      const lastSeenMinutes = minutesSince(user.last_sign_in_at, now2)
      return {
        id: user.id,
        label: userLabel(user),
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at,
        lastSeenMinutes,
        online: lastSeenMinutes !== null && lastSeenMinutes <= onlineWindowMinutes,
        activeRecently: lastSeenMinutes !== null && lastSeenMinutes <= recentWindowMinutes,
        emailConfirmed: Boolean(user.email_confirmed_at),
        mfaFactors: Array.isArray(user.factors) ? user.factors.length : null,
        bannedUntil: user.banned_until ?? null,
      }
    })
    .sort((a, b) => (a.lastSeenMinutes ?? Infinity) - (b.lastSeenMinutes ?? Infinity))

  const onlineCount = present.filter((user) => user.online).length
  const recentCount = present.filter((user) => user.activeRecently).length
  const unconfirmed = present.filter((user) => !user.emailConfirmed).length
  if (unconfirmed > 0) {
    findings.push({
      severity: "warning",
      code: "UNCONFIRMED_EMAILS",
      title: `${unconfirmed} непотвърдени имейл адреса`,
      detail: "Регистрации без потвърден имейл — често ботове или изоставени регистрации.",
      href: `https://supabase.com/dashboard/project/${ref}/auth/users`,
    })
  }

  const audit = await collectAuthEvents(ref, token, now2)
  findings.push(...audit.findings)

  return {
    configured: true,
    available: true,
    reason: null,
    findings,
    data: {
      project: {
        ref,
        name: project.name,
        region: project.region,
        status: project.status,
        organizationId: project.organization_id,
        createdAt: project.created_at,
        dashboardUrl: `https://supabase.com/dashboard/project/${ref}`,
      },
      health: {
        available: health.ok,
        services: healthRows.map((row) => ({ name: row.name || row.service, status: row.status })),
      },
      users: { available: usersAvailable, total: users.length, onlineCount, recentCount, rows: present.slice(0, 100) },
      authEvents: audit.data,
      emailVisible: PRESENCE_SHOWS_EMAIL,
    },
  }
}

/**
 * Auth events from the Supabase auth audit log.
 *
 * This is where brute-force and credential-stuffing attempts are visible: many
 * `login` / `token_refreshed` / `user_recovery_requested` entries for one IP or
 * one user inside a short window. The console reads it via the Management API
 * when available; when it is not, it says so rather than showing an empty radar.
 */
async function collectAuthEvents(ref, token, now) {
  const findings = []
  const windowMinutes = 60
  const burstThreshold = 10

  const result = await opsFetch(
    `${MGMT}/projects/${ref}/analytics/endpoints/logs.all?sql=${encodeURIComponent(
      "select timestamp, event_message, metadata from auth_logs order by timestamp desc limit 500",
    )}`,
    { json: true, headers: headers(token) },
  )

  if (!result.ok) {
    return {
      findings,
      data: {
        available: false,
        reason: result.status === 404 ? "auth_logs_endpoint_unavailable" : result.error || `http_${result.status}`,
        window: { minutes: windowMinutes, burstThreshold },
        bursts: [],
        totals: null,
      },
    }
  }

  const rows = Array.isArray(result.data) ? result.data : result.data?.result || []
  const byActor = new Map()
  const totals = { login: 0, logout: 0, tokenRefreshed: 0, recovery: 0, mfa: 0 }

  for (const row of rows) {
    const message = String(row.event_message || "").toLowerCase()
    const timestamp = row.timestamp || row.created_at
    const ageMinutes = minutesSince(timestamp, now)
    const actor = row.metadata?.ip || row.metadata?.actor_id || row.metadata?.user_id || "unknown"

    if (message.includes("login") || message.includes("password")) totals.login += 1
    if (message.includes("logout")) totals.logout += 1
    if (message.includes("token_refreshed") || message.includes("refresh")) totals.tokenRefreshed += 1
    if (message.includes("recovery") || message.includes("reset")) totals.recovery += 1
    if (message.includes("mfa") || message.includes("factor")) totals.mfa += 1

    if (ageMinutes === null || ageMinutes > windowMinutes) continue
    const bucket = byActor.get(actor) || { actor, count: 0, first: timestamp, last: timestamp }
    bucket.count += 1
    bucket.last = timestamp
    byActor.set(actor, bucket)
  }

  const bursts = [...byActor.values()]
    .filter((bucket) => bucket.count >= burstThreshold)
    .sort((a, b) => b.count - a.count)

  for (const burst of bursts) {
    findings.push({
      severity: "critical",
      code: "AUTH_BURST_DETECTED",
      title: `Възможен brute-force: ${burst.count} опита за ${windowMinutes} мин`,
      detail: `Актор ${burst.actor} — последен ${burst.last}. Провери IP и потребител.`,
      href: `https://supabase.com/dashboard/project/${ref}/logs/auth-logs`,
    })
  }

  return {
    findings,
    data: {
      available: true,
      reason: null,
      window: { minutes: windowMinutes, burstThreshold },
      bursts,
      totals,
      sampleSize: rows.length,
    },
  }
}
