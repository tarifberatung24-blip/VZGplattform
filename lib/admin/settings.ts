import "server-only"
import { recordAdminAudit } from "./audit"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"

/**
 * The environment keys the console reports on. A key here is a name only — the
 * screen answers "set" or "missing" and never reads or prints the value.
 *
 * This list is a deliberate, closed choice: it names the variables that decide
 * whether the platform can do its job, without turning the screen into a dump of
 * the whole environment.
 */
export const SETTING_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "ADMIN_EMAILS",
  "EDITOR_ADMIN_EMAILS",
  "OPENROUTER_API_KEY",
  "AI_BASE_URL",
  "AI_API_KEY",
  "AI_MODEL",
  "WELCOME_DESK_TRANSLATION_ENABLED",
  "WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS",
  "WELCOME_DESK_DOCUMENT_AI_ENABLED",
  "WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS",
  "AI_DAILY_LIMIT",
  "AI_MONTHLY_LIMIT",
  "HORIZON_SMTP_HOST",
  "HORIZON_EMAIL_TOKEN_ENCRYPTION_KEY",
  "HORIZON_GOOGLE_CLIENT_ID",
  "NOTIFICATIONS_CRON_SECRET",
] as const

export type SettingRow = { key: string; set: boolean }

export type SettingsResult = { rows: SettingRow[]; notConfigured: boolean }

/** Which of `SETTING_KEYS` are present. Values are never read into this result. */
export async function loadSettings(admin: AdminIdentity): Promise<SettingsResult> {
  const rows: SettingRow[] = SETTING_KEYS.map((key) => ({ key, set: Boolean(process.env[key]) }))
  const db = createJourneyDb()
  if (db) await recordAdminAudit(db, admin, "admin.view_settings", { keys: rows.length, set: rows.filter((row) => row.set).length })
  return { rows, notConfigured: !db }
}
