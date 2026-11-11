import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import { resolveSmtpConfig } from "@/lib/horizon/connectors/store"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

/**
 * The Emails screen: how the platform's outbound mail is configured and what the
 * notification system has produced.
 *
 * Nothing here reads a message body, a recipient address or a token. `user_email_connections`
 * stores OAuth ciphertext; only a count of connections is read, never a row. The
 * notification half is counts by kind, which are already anonymised at the source.
 */

export type EmailKindCount = { kind: string; total: number; unread: number; pendingEmail: number }

export type EmailsResult = {
  /** Whether SMTP is fully configured. A host is never shown, only whether it is set. */
  smtpConfigured: boolean
  smtpMissing: readonly string[]
  /** Where the SMTP configuration comes from: the console, the environment, or nowhere. */
  smtpSource: "database" | "environment" | "none"
  /** Google OAuth client presence, so an owner can see why "connect mailbox" is off. */
  googleConfigured: boolean
  connections: number
  preferencesOptedOut: number
  notifications: EmailKindCount[]
  error: string | null
  notConfigured: boolean
}

export async function loadEmails(admin: AdminIdentity): Promise<EmailsResult> {
  const resolved = await resolveSmtpConfig()
  const smtp = resolved.config
  const googleConfigured = Boolean(
    process.env.HORIZON_GOOGLE_CLIENT_ID &&
      process.env.HORIZON_GOOGLE_CLIENT_SECRET &&
      process.env.HORIZON_GOOGLE_REDIRECT_URI &&
      process.env.HORIZON_EMAIL_TOKEN_ENCRYPTION_KEY,
  )

  const base = {
    smtpConfigured: smtp.ok,
    smtpMissing: smtp.ok ? [] : smtp.missing,
    smtpSource: resolved.source,
    googleConfigured,
  }

  const db = createJourneyDb()
  if (!db) {
    return { ...base, connections: 0, preferencesOptedOut: 0, notifications: [], error: null, notConfigured: true }
  }

  const [connections, prefs, notifications] = await Promise.all([
    db.from("user_email_connections").select("user_id", { count: "exact", head: true }),
    db.from("notification_preferences").select("user_id", { count: "exact", head: true }).eq("email_enabled", false),
    db.from("user_notifications").select("kind,read_at,emailed_at").limit(5000),
  ])

  const byKind = new Map<string, EmailKindCount>()
  for (const row of notifications.data ?? []) {
    const entry = byKind.get(row.kind) ?? { kind: row.kind, total: 0, unread: 0, pendingEmail: 0 }
    entry.total += 1
    if (!row.read_at) entry.unread += 1
    if (!row.emailed_at) entry.pendingEmail += 1
    byKind.set(row.kind, entry)
  }

  await recordAdminAudit(db, admin, "admin.view_emails", {
    connections: connections.count ?? 0,
    kinds: byKind.size,
  })

  return {
    ...base,
    connections: connections.count ?? 0,
    preferencesOptedOut: prefs.count ?? 0,
    notifications: [...byKind.values()].sort((a, b) => b.total - a.total),
    error: notifications.error?.message ?? null,
    notConfigured: false,
  }
}
