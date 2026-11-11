import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

const WINDOW_DAYS = 30
const DAY_MS = 86_400_000

export type ConsentPurposeRow = {
  purpose: string
  granted: number
  revoked: number
  versions: string[]
}

export type AccountStats = {
  total: number
  confirmed: number
  unconfirmed: number
  seenLast30: number
  neverSeen: number
}

export type SecurityResult = {
  purposes: ConsentPurposeRow[]
  accounts: AccountStats | null
  error: string | null
  notConfigured: boolean
}

/**
 * Consent state by purpose, plus account/session aggregates from Supabase Auth.
 *
 * Only the purpose, the boolean and the text version are read — never who consented,
 * and never any customer text. Account aggregates are counts only: Supabase Auth does
 * not expose MFA state through the Admin API, so this screen states that limitation
 * instead of implying coverage it does not have.
 */
export async function loadSecurity(admin: AdminIdentity, now = new Date()): Promise<SecurityResult> {
  const db = createJourneyDb()
  if (!db) return { purposes: [], accounts: null, error: null, notConfigured: true }

  const [consentsResult, usersResult] = await Promise.all([
    db.from("user_consents").select("purpose,granted,text_version"),
    db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ])

  const byPurpose = new Map<string, ConsentPurposeRow>()
  for (const row of consentsResult.data ?? []) {
    const existing = byPurpose.get(row.purpose)
    const entry: ConsentPurposeRow = existing ?? { purpose: row.purpose, granted: 0, revoked: 0, versions: [] }
    if (row.granted) entry.granted += 1
    else entry.revoked += 1
    if (row.text_version && !entry.versions.includes(row.text_version)) entry.versions.push(row.text_version)
    byPurpose.set(row.purpose, entry)
  }

  const users = usersResult.data?.users ?? []
  const cutoff = now.getTime() - WINDOW_DAYS * DAY_MS
  const accounts: AccountStats = {
    total: users.length,
    confirmed: users.filter((user) => Boolean(user.confirmed_at ?? user.email_confirmed_at)).length,
    unconfirmed: users.filter((user) => !(user.confirmed_at ?? user.email_confirmed_at)).length,
    seenLast30: users.filter((user) => user.last_sign_in_at && Date.parse(user.last_sign_in_at) >= cutoff).length,
    neverSeen: users.filter((user) => !user.last_sign_in_at).length,
  }

  await recordAdminAudit(db, admin, "admin.view_security", { rows: (consentsResult.data ?? []).length, users: users.length })

  return {
    purposes: [...byPurpose.values()].sort((a, b) => a.purpose.localeCompare(b.purpose)),
    accounts,
    error: consentsResult.error?.message ?? usersResult.error?.message ?? null,
    notConfigured: false,
  }
}
