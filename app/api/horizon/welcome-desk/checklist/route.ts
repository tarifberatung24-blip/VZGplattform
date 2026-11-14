import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { createCaseEngine } from "@/lib/horizon/case"
import {
  isChecklistStatus,
  isChecklistStepKey,
  normalizeChecklistState,
  summarizeChecklist,
  type ChecklistItemState,
  type ChecklistStatus,
  type ChecklistStepKey,
} from "@/lib/welcome-desk/checklist"
import { buildEmployerCase, isCompleteIntake, type WorkerIntake } from "@/lib/welcome-desk/employer-case"

export const runtime = "nodejs"

/**
 * The Welcome Desk checklist API: one worker is one case, and this route keeps
 * that case's onboarding steps.
 *
 * - `POST`  creates a worker case (through the canonical owner-scoped case
 *           engine) and its fresh six-step checklist.
 * - `GET`   returns one case's checklist, always normalized to the full six
 *           steps in canonical order, with a progress summary.
 * - `PATCH` moves one step's status (and optional note).
 *
 * Every query filters by `owner_id`, and the table is additionally protected by
 * `auth.uid()` RLS, so a caller can never read or write another account's
 * checklist. When the migration is not applied yet (no table), reads report
 * `available:false` and the app falls back to the in-memory checklist, so
 * merging this code before the migration lands is safe.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A missing table means "not applied yet", not an error to surface. */
function unavailable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")
}

type StoredRow = { case_id: string; step_key: string; status: string; note: string | null }

function toItems(rows: readonly StoredRow[]): ChecklistItemState[] {
  return rows.map((row) => ({
    key: row.step_key as ChecklistStepKey,
    status: (isChecklistStatus(row.status) ? row.status : "todo") as ChecklistStatus,
    note: row.note,
  }))
}

/** Creates a worker case and its checklist. */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`welcome-desk-intake:${user.id}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const raw = (await request.json().catch(() => null)) as Partial<WorkerIntake> | null
  if (!raw || !isCompleteIntake(raw)) return NextResponse.json({ code: "WELCOME_DESK_INTAKE_INVALID" }, { status: 400 })

  const engine = await createCaseEngine()
  if (!engine.configured) return NextResponse.json({ code: "WELCOME_DESK_NOT_CONFIGURED" }, { status: 503 })
  if (!engine.repository) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const { caseInput, checklist } = buildEmployerCase(raw)
  const created = await engine.repository.createCase(caseInput)
  if (created.error || !created.data) return NextResponse.json({ code: "WELCOME_DESK_CASE_FAILED" }, { status: 503 })

  const caseId = created.data.id
  const rows = checklist.map((item) => ({
    owner_id: user.id,
    case_id: caseId,
    step_key: item.key,
    status: item.status,
    worker_language: raw.language,
    updated_by: user.id,
  }))
  const { error } = await supabase.from("welcome_desk_checklist_items").insert(rows)
  if (error) {
    // The case exists; a missing checklist table must not fail the intake. The
    // checklist is derivable from the case, so report it as not saved.
    if (unavailable(error)) {
      return NextResponse.json({ available: false, caseId, checklist, progress: summarizeChecklist(checklist) }, { status: 201 })
    }
    return NextResponse.json({ code: "WELCOME_DESK_CHECKLIST_FAILED", caseId }, { status: 503 })
  }
  return NextResponse.json({ available: true, caseId, checklist, progress: summarizeChecklist(checklist) }, { status: 201 })
}

/** Reads one case's checklist, normalized to the full six steps. */
export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const caseId = new URL(request.url).searchParams.get("caseId")
  if (!caseId || !UUID.test(caseId)) return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })

  const { data, error } = await supabase
    .from("welcome_desk_checklist_items")
    .select("case_id,step_key,status,note")
    .eq("owner_id", user.id)
    .eq("case_id", caseId)
  if (error) {
    if (unavailable(error)) {
      return NextResponse.json({ available: false, checklist: normalizeChecklistState([]) }, { status: 200 })
    }
    return NextResponse.json({ code: "WELCOME_DESK_CHECKLIST_UNAVAILABLE" }, { status: 503 })
  }

  const checklist = normalizeChecklistState(toItems((data ?? []) as StoredRow[]))
  return NextResponse.json(
    { available: true, caseId, checklist, progress: summarizeChecklist(checklist) },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  )
}

/** Moves one step's status. */
export async function PATCH(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const body = (await request.json().catch(() => null)) as
    | { caseId?: unknown; stepKey?: unknown; status?: unknown; note?: unknown }
    | null
  if (typeof body?.caseId !== "string" || !UUID.test(body.caseId)) {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  }
  if (!isChecklistStepKey(body.stepKey) || !isChecklistStatus(body.status)) {
    return NextResponse.json({ code: "WELCOME_DESK_STEP_INVALID" }, { status: 400 })
  }
  const note = typeof body.note === "string" ? body.note.slice(0, 500) : null

  const { error } = await supabase
    .from("welcome_desk_checklist_items")
    .update({ status: body.status, note, updated_by: user.id })
    .eq("owner_id", user.id)
    .eq("case_id", body.caseId)
    .eq("step_key", body.stepKey)
  if (error) {
    if (unavailable(error)) return NextResponse.json({ available: false }, { status: 200 })
    return NextResponse.json({ code: "WELCOME_DESK_UPDATE_FAILED" }, { status: 503 })
  }

  const { data } = await supabase
    .from("welcome_desk_checklist_items")
    .select("case_id,step_key,status,note")
    .eq("owner_id", user.id)
    .eq("case_id", body.caseId)
  const checklist = normalizeChecklistState(toItems((data ?? []) as StoredRow[]))
  return NextResponse.json({ available: true, caseId: body.caseId, checklist, progress: summarizeChecklist(checklist) }, { status: 200 })
}
