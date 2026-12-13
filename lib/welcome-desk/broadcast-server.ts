import "server-only"

import { canAccessWelcomeDeskCase, type WelcomeDeskCaseAccess } from "./access"
import { workerLanguageOf } from "./pilot"
import { loadWelcomeDeskMemberships, type WelcomeDeskSupabaseClient } from "./server-access"
import { translateSiteMessage } from "./translation"
import type { WorkerLanguage } from "./checklist"

export const BROADCAST_MAX_CASES = 200
export const BROADCAST_MAX_TEXT = 2000

export type BroadcastResult = { sent: number; skipped: number }

/**
 * Staff: one message to many workers. Each worker gets an ordinary chat
 * message on their own case (the existing 1:1 channel), translated once per
 * worker language with the same translation as the 1:1 chat. Cases the staff
 * may not message are skipped; the insert runs with the staff's own client, so
 * RLS decides last.
 */
export async function broadcastMessage(
  supabase: WelcomeDeskSupabaseClient,
  userId: string,
  input: { caseIds: string[]; text: string },
): Promise<{ ok: true; result: BroadcastResult } | { ok: false; error: "UNAVAILABLE" | "NONE_ALLOWED" }> {
  const memberships = await loadWelcomeDeskMemberships(supabase, userId)
  if (memberships === null) return { ok: false, error: "UNAVAILABLE" }
  const cases = await supabase
    .from("cases")
    .select("id, owner_id, title, conversation_locale, horizon_module, organization_id")
    .in("id", input.caseIds)
  if (cases.error) return { ok: false, error: "UNAVAILABLE" }
  const allowed = ((cases.data ?? []) as WelcomeDeskCaseAccess[]).filter((caseRecord) =>
    caseRecord.organization_id !== null && canAccessWelcomeDeskCase({ userId, caseRecord, memberships, action: "case" }),
  )
  if (allowed.length === 0) return { ok: false, error: "NONE_ALLOWED" }

  const steps = await supabase.from("welcome_desk_checklist_items").select("case_id, worker_language").in("case_id", allowed.map((row) => row.id))
  const stepLanguage = new Map<string, string>()
  for (const row of (steps.data ?? []) as Array<{ case_id: string; worker_language: string }>) {
    if (!stepLanguage.has(row.case_id)) stepLanguage.set(row.case_id, row.worker_language)
  }
  const languageOf = (row: WelcomeDeskCaseAccess): WorkerLanguage => workerLanguageOf(stepLanguage.get(row.id) ?? row.conversation_locale)

  const translations = new Map<WorkerLanguage, string>()
  for (const language of new Set(allowed.map(languageOf))) {
    translations.set(language, await translateSiteMessage(input.text, "de", language))
  }

  const rows = allowed.map((row) => ({
    owner_id: row.owner_id,
    case_id: row.id,
    sender_role: "manager" as const,
    status_tag: null,
    original_text: input.text,
    original_lang: "de",
    translated_text_de: input.text,
    translated_text_worker: translations.get(languageOf(row)) ?? input.text,
  }))
  const inserted = await supabase.from("welcome_desk_site_messages").insert(rows).select("id")
  if (inserted.error) return { ok: false, error: "UNAVAILABLE" }
  const sent = (inserted.data ?? []).length
  return { ok: true, result: { sent, skipped: input.caseIds.length - sent } }
}
