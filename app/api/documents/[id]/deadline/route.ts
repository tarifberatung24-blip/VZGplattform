import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { recordAuditEvent } from "@/lib/office/supabase/record-audit-event"
import { toDeadlineState } from "@/lib/letters/deadline-guard"
import { parseIsoDate, UUID_PATTERN } from "@/lib/letters/explanation"

const json = (body: Record<string, unknown>, status: number) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })

const ACTIONS = new Set(["done", "undo", "set_date"])
const DAY_MS = 86_400_000
/** A corrected date must be a plausible letter deadline, not a typo years away. */
const MAX_PAST_DAYS = 366
const MAX_FUTURE_DAYS = 2 * 366

/**
 * POST /api/documents/[id]/deadline — the user's actions on a letter's deadline
 * (letter deadline guard): `done` stops the reminders, `undo` restarts them,
 * `set_date` corrects the date the explainer read (an empty date goes back to
 * the letter's own). Authorization is the caller's session: the document must
 * be in the caller's household, and the status table is owner-only (RLS).
 * The audit log carries ids and the action only.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return json({ code: "DOCUMENT_NOT_FOUND" }, 404)

  let body: { action?: unknown; date?: unknown }
  try {
    const parsed: unknown = await request.json()
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ code: "DEADLINE_REQUEST_INVALID" }, 400)
    body = parsed
  } catch {
    return json({ code: "DEADLINE_REQUEST_INVALID" }, 400)
  }
  const action = typeof body.action === "string" && ACTIONS.has(body.action) ? body.action : null
  if (!action) return json({ code: "DEADLINE_REQUEST_INVALID" }, 400)

  let overrideDate: string | null = null
  if (action === "set_date") {
    const raw = typeof body.date === "string" ? body.date.trim() : null
    if (raw === null) return json({ code: "DEADLINE_DATE_INVALID" }, 400)
    if (raw) {
      overrideDate = parseIsoDate(raw)
      if (!overrideDate) return json({ code: "DEADLINE_DATE_INVALID" }, 400)
      const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)
      const days = (Date.parse(`${overrideDate}T00:00:00Z`) - today) / DAY_MS
      if (days < -MAX_PAST_DAYS || days > MAX_FUTURE_DAYS) return json({ code: "DEADLINE_DATE_INVALID" }, 400)
    }
  }

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ code: "DEADLINE_NOT_AUTHENTICATED" }, 401)
    const householdId = await ensureHousehold(supabase)

    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id")
      .eq("id", id)
      .eq("household_id", householdId)
      .maybeSingle()
    if (documentError) return json({ code: "SCHEMA_NOT_VERIFIED" }, 503)
    if (!document) return json({ code: "DOCUMENT_NOT_FOUND" }, 404)

    const { data: existing, error: readError } = await supabase
      .from("letter_deadline_status")
      .select("document_id,done_at,override_date")
      .eq("document_id", id)
      .eq("user_id", user.id)
      .maybeSingle()
    if (readError) return json({ code: "SCHEMA_NOT_VERIFIED" }, 503)

    const now = new Date().toISOString()
    const changes: { done_at?: string | null; override_date?: string | null; updated_at: string } = { updated_at: now }
    if (action === "done") changes.done_at = existing?.done_at ?? now
    if (action === "undo") changes.done_at = null
    // A corrected date is a new deadline: its reminders start again.
    if (action === "set_date") {
      changes.override_date = overrideDate
      changes.done_at = null
    }

    // Insert or update by hand: the session may update only these columns, so
    // an upsert (which also writes the key columns) would be refused.
    const { data: saved, error: writeError } = existing
      ? await supabase
        .from("letter_deadline_status")
        .update(changes)
        .eq("document_id", id)
        .eq("user_id", user.id)
        .select("document_id,done_at,override_date")
        .maybeSingle()
      : await supabase
        .from("letter_deadline_status")
        .insert({ document_id: id, user_id: user.id, done_at: null, override_date: null, ...changes })
        .select("document_id,done_at,override_date")
        .maybeSingle()
    if (writeError || !saved) return json({ code: "DEADLINE_SAVE_FAILED" }, 503)

    await recordAuditEvent(supabase, {
      actorId: user.id,
      action: "document.deadline_updated",
      metadata: { entityType: "document", entityId: id, summary: "Letter deadline updated by the user", deadlineAction: action },
    })
    return json({ status: "saved", state: toDeadlineState(saved) }, 200)
  } catch {
    return json({ code: "DEADLINE_SAVE_FAILED" }, 503)
  }
}
