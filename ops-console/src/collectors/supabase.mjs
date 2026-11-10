/**
 * Supabase collector — project health, auth users (presence) and auth activity.
 *
 * The project REST + Auth admin API is used with the project secret key, because
 * that path works today: `GET /auth/v1/admin/users` and `/rest/v1/<table>` answer
 * 200 with the secret key, while the Management API personal access token has
 * returned 401 in this environment. The Management API is used only as a
 * best-effort extra for the auth log endpoint.
 *
 * Presence is derived from `auth.users.last_sign_in_at` — the only real signal
 * Supabase stores. No customer content is read: never a document, a message, a
 * case body or an extracted fact. Counts and metadata only.
 *
 * Personal data rule: an email is shown only when the owner has explicitly
 * confirmed it is acceptable; otherwise the user is identified by a masked label.
 */

import { opsFetch } from "../guard.mjs"

/** Flip to true only if the owner confirms emails may be shown in the console. */
export const PRESENCE_SHOWS_EMAIL = false

/** The project host must be allowlisted per run, because it is config-derived. */
export function supabaseHosts(config) {
  const url = config.supabase.url
  try {
    return { [new URL(url).hostname.toLowerCase()]: "HORIZON Supabase project" }
  } catch {
    return {}
  }
}

function projectHeaders(config) {
  const key = config.supabase.secretKey
  return { apikey: key, authorization: `Bearer ${key}` }
}

function mgmtHeaders(token) {
  return { authorization: `Bearer ${token}`, accept: "application/json" }
}

function unconfigured(reason = "supabase_not_configured") {
  return { configured: false, available: false, reason, findings: [], data: null }
}

/** A stable, non-identifying label for a user row. */
export function userLabel(user, { showEmail = PRESENCE_SHOWS_EMAIL } = {}) {
  const email = typeof user.email === "string" ? user.email : null
  if (showEmail && email) return email
  if (email && email.includes("@")) {
    const [name, domain] = email.split("@")
    return `${name.slice(0, 2)}•••@${domain}`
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

/** Count rows in a table via the `Content-Range` header, without downloading them. */
async function countRows(config, table, allowedHosts) {
  const result = await opsFetch(`${config.supabase.url}/rest/v1/${table}?select=id`, {
    headers: { ...projectHeaders(config), prefer: "count=exact", range: "0-0" },
    allowedHosts,
  })
  const range = result.headers?.["content-range"] || null
  if (!range) return null
  const total = range.split("/")[1]
  return total === "*" || total == null ? null : Number(total)
}

/**
 * Collect project health, presence and auth activity.
 *
 * `now` is injectable so presence windows are deterministic in tests.
 */
export async function collectSupabase(config, now = new Date()) {
  const { url, secretKey, managementToken, projectRef } = config.supabase
  if (!url || !secretKey) return unconfigured(!url ? "supabase_url_missing" : "supabase_secret_key_missing")

  const allowedHosts = supabaseHosts(config)
  const findings = []

  // 1. Presence + users, from the Auth admin API.
  const usersResult = await opsFetch(`${url}/auth/v1/admin/users?per_page=200`, {
    json: true,
    headers: projectHeaders(config),
    allowedHosts,
  })

  let users = []
  let usersAvailable = false
  if (usersResult.ok) {
    const body = usersResult.data
    users = Array.isArray(body) ? body : body?.users || []
    usersAvailable = true
  } else if (usersResult.status === 401 || usersResult.status === 403) {
    findings.push({
      severity: "warning",
      code: "SUPABASE_AUTH_USERS_UNAVAILABLE",
      title: "Списъкът с потребители е недостъпен",
      detail: `Auth admin API върна ${usersResult.status}.`,
      href: projectRef ? `https://supabase.com/dashboard/project/${projectRef}/auth/users` : null,
    })
  }

  const onlineWindowMinutes = 15
  const recentWindowMinutes = 24 * 60
  const present = users
    .map((user) => {
      const lastSeenMinutes = minutesSince(user.last_sign_in_at, now)
      return {
        id: user.id,
        label: userLabel(user),
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at,
        lastSeenMinutes,
        online: lastSeenMinutes !== null && lastSeenMinutes <= onlineWindowMinutes,
        activeRecently: lastSeenMinutes !== null && lastSeenMinutes <= recentWindowMinutes,
        emailConfirmed: Boolean(user.email_confirmed_at || user.confirmed_at),
        mfaFactors: Array.isArray(user.factors) ? user.factors.length : null,
        bannedUntil: user.banned_until ?? null,
        anonymous: Boolean(user.is_anonymous),
      }
    })
    .sort((a, b) => (a.lastSeenMinutes ?? Infinity) - (b.lastSeenMinutes ?? Infinity))

  const onlineCount = present.filter((user) => user.online).length
  const recentCount = present.filter((user) => user.activeRecently).length
  const unconfirmed = present.filter((user) => !user.emailConfirmed).length
  const anonymous = present.filter((user) => user.anonymous).length

  if (unconfirmed > 0) {
    findings.push({
      severity: "warning",
      code: "UNCONFIRMED_EMAILS",
      title: `${unconfirmed} непотвърдени имейл адреса`,
      detail: "Регистрации без потвърден имейл — често ботове или изоставени регистрации.",
      href: projectRef ? `https://supabase.com/dashboard/project/${projectRef}/auth/users` : null,
    })
  }
  if (anonymous > 0) {
    findings.push({
      severity: "warning",
      code: "ANONYMOUS_USERS",
      title: `${anonymous} анонимни потребители`,
      detail: "Анонимни сесии — провери дали това е очаквано.",
      href: null,
    })
  }

  // 2. Row counts — the "is data flowing" signal, no content.
  const [profiles, cases, auditEvents, productEvents, documents] = await Promise.all([
    countRows(config, "profiles", allowedHosts),
    countRows(config, "cases", allowedHosts),
    countRows(config, "audit_events", allowedHosts),
    countRows(config, "product_events", allowedHosts),
    countRows(config, "documents", allowedHosts),
  ])

  // 3. Auth activity — best effort. Prefer the Management auth-logs endpoint.
  const authEvents = await collectAuthEvents(config, managementToken, now, findings)

  return {
    configured: true,
    available: true,
    reason: null,
    findings,
    data: {
      project: {
        ref: projectRef,
        url,
        dashboardUrl: projectRef ? `https://supabase.com/dashboard/project/${projectRef}` : null,
      },
      counts: { profiles, cases, auditEvents, productEvents, documents },
      users: { available: usersAvailable, total: users.length, onlineCount, recentCount, unconfirmed, anonymous, rows: present.slice(0, 100) },
      authEvents,
      emailVisible: PRESENCE_SHOWS_EMAIL,
    },
  }
}

/**
 * Auth events from the Supabase Management auth-log endpoint, when its token is
 * available. This is where brute-force attempts are visible. When it is not
 * available the console says so, rather than showing an empty radar.
 */
async function collectAuthEvents(config, managementToken, now, findings) {
  const windowMinutes = 60
  const burstThreshold = 10
  const base = { window: { minutes: windowMinutes, burstThreshold }, bursts: [], totals: null }

  if (!managementToken || !config.supabase.projectRef) {
    return { ...base, available: false, reason: "management_token_missing" }
  }

  const sql = "select timestamp, event_message, metadata from auth_logs order by timestamp desc limit 500"
  const result = await opsFetch(
    `https://api.supabase.com/v1/projects/${config.supabase.projectRef}/analytics/endpoints/logs.all?sql=${encodeURIComponent(sql)}`,
    { json: true, headers: mgmtHeaders(managementToken) },
  )

  if (!result.ok) {
    return { ...base, available: false, reason: result.status === 401 ? "management_token_rejected" : result.error || `http_${result.status}` }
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
    const bucket = byActor.get(actor) || { actor, count: 0, last: timestamp }
    bucket.count += 1
    bucket.last = timestamp
    byActor.set(actor, bucket)
  }

  const bursts = [...byActor.values()].filter((bucket) => bucket.count >= burstThreshold).sort((a, b) => b.count - a.count)
  for (const burst of bursts) {
    findings.push({
      severity: "critical",
      code: "AUTH_BURST_DETECTED",
      title: `Възможен brute-force: ${burst.count} опита за ${windowMinutes} мин`,
      detail: `Актор ${burst.actor} — последен ${burst.last}. Провери IP и потребител.`,
      href: `https://supabase.com/dashboard/project/${config.supabase.projectRef}/logs/auth-logs`,
    })
  }

  return { available: true, reason: null, window: { minutes: windowMinutes, burstThreshold }, bursts, totals, sampleSize: rows.length }
}
