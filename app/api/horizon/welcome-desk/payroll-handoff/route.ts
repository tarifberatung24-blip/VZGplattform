import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { recordAuditEvent } from "@/lib/office/supabase/record-audit-event"
import { checkRateLimit } from "@/lib/rate-limit"
import { authorizeWelcomeDeskCase } from "@/lib/welcome-desk/server-access"
import { PAYROLL_HANDOFF_FACT_KEY, payrollHandoffIdempotencyKey } from "@/lib/welcome-desk/payroll"
import { loadPayrollSummary } from "@/lib/welcome-desk/payroll-server"
import { dispatchWelcomeDeskNotification, listOrgAdminRecipients } from "@/lib/welcome-desk/notifications"

export const runtime = "nodejs"

/**
 * Human payroll handoff for one Welcome Desk case.
 *
 * - `GET  ?caseId=` returns the payroll summary: steps with due date, assignee
 *   and overdue flag, the payroll-ready derivation, assignable staff and the
 *   handoff record. Any staff member of the case may read it.
 * - `POST {caseId}` records the one-time handoff. Owner/admin of the case
 *   organization only; the case must be payroll-ready. Nothing is automated:
 *   no status, stage or external system is changed, and no Steuer-ID,
 *   SV-Nummer or IBAN value is read or stored — only who released the case
 *   and when.
 *
 * The handoff is a row on the existing `extracted_facts` table with a unique
 * `(owner_id, idempotency_key)`, so a double click cannot hand off twice. A
 * database trigger refuses that fact key for session roles, so only this
 * server path can create it. In-app notifications go to the Welcome Desk
 * notification store, which has no inbox UI yet (same as review notifications).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NO_STORE = { "Cache-Control": "no-store" }

export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rawCaseId = new URL(request.url).searchParams.get("caseId")
  if (!rawCaseId || !UUID.test(rawCaseId)) return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  const caseId = rawCaseId.toLowerCase()

  const result = await loadPayrollSummary(supabase, user.id, caseId)
  if (result.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (result.kind === "not_found") return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
  return NextResponse.json(result.summary, { status: 200, headers: NO_STORE })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`welcome-desk-payroll-handoff:${user.id}`, { limit: 30, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const body = (await request.json().catch(() => null)) as { caseId?: unknown } | null
  if (typeof body?.caseId !== "string" || !UUID.test(body.caseId)) {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  }
  // Canonical lower-case id: the idempotency key, fact, audit and notification
  // must not differ between `ABC…` and `abc…` for the same case.
  const caseId = body.caseId.toLowerCase()

  const authorization = await authorizeWelcomeDeskCase(supabase, user.id, caseId, "payroll_handoff")
  if (authorization.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (authorization.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_PAYROLL_HANDOFF_FORBIDDEN" }, { status: 403 })
  if (authorization.kind !== "allowed") return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
  const caseRecord = authorization.caseRecord
  if (!caseRecord.organization_id) {
    return NextResponse.json({ code: "WELCOME_DESK_PAYROLL_HANDOFF_FORBIDDEN" }, { status: 403 })
  }

  const loaded = await loadPayrollSummary(supabase, user.id, caseId)
  if (loaded.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (loaded.kind !== "ok") return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
  const summary = loaded.summary
  if (summary.handoff) {
    return NextResponse.json({ code: "WELCOME_DESK_PAYROLL_ALREADY_HANDED_OFF", handoff: summary.handoff }, { status: 409 })
  }
  if (!summary.readiness.ready) {
    return NextResponse.json({ code: "WELCOME_DESK_PAYROLL_NOT_READY", readiness: summary.readiness }, { status: 409 })
  }

  // The fact belongs to the case owner, who may not be the acting admin, so the
  // write needs the service role. Without it the handoff is not possible.
  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "WELCOME_DESK_NOT_CONFIGURED" }, { status: 503 })

  const handedOffAt = new Date().toISOString()
  const inserted = await admin.from("extracted_facts").insert({
    owner_id: caseRecord.owner_id,
    case_id: caseId,
    organization_id: caseRecord.organization_id,
    key: PAYROLL_HANDOFF_FACT_KEY,
    value: user.id,
    evidence: handedOffAt,
    source_type: "user",
    critical: false,
    idempotency_key: payrollHandoffIdempotencyKey(caseId),
  })
  if (inserted.error) {
    if (inserted.error.code === "23505") {
      return NextResponse.json({ code: "WELCOME_DESK_PAYROLL_ALREADY_HANDED_OFF" }, { status: 409 })
    }
    return NextResponse.json({ code: "WELCOME_DESK_PAYROLL_HANDOFF_FAILED" }, { status: 503 })
  }

  // The audit event is part of the handoff, not best-effort: if it cannot be
  // written, the handoff record is removed again and the request fails.
  // `audit_events` binds (case_id, actor_id) to the case owner and requires an
  // actor, so an admin who is not the owner is recorded with the real actor and
  // the case in metadata (case_id null). The owner's own handoff keeps case_id.
  const stepSnapshot = summary.steps.map((step) => ({ key: step.key, status: step.status, dueDate: step.dueDate }))
  const audited = await recordAuditEvent(admin, {
    actorId: user.id,
    caseId: user.id === caseRecord.owner_id ? caseId : null,
    action: "welcome_desk.payroll_handoff",
    metadata: { caseId, caseOwnerId: caseRecord.owner_id, organizationId: caseRecord.organization_id, handedOffAt, steps: stepSnapshot, automated: false },
  })
  if (!audited) {
    await admin
      .from("extracted_facts")
      .delete()
      .eq("owner_id", caseRecord.owner_id)
      .eq("idempotency_key", payrollHandoffIdempotencyKey(caseId))
    return NextResponse.json({ code: "WELCOME_DESK_PAYROLL_AUDIT_FAILED" }, { status: 503 })
  }

  const recipients = await listOrgAdminRecipients(caseRecord.organization_id)
  await dispatchWelcomeDeskNotification({
    organizationId: caseRecord.organization_id,
    recipientUserIds: recipients,
    kind: "onboarding_status",
    title: "Welcome Desk: handed off to payroll",
    body: "A case was released to payroll by a person. Open the handoff summary to print it. No identifier values are stored in HORIZON.",
    payload: { caseId, handedOffAt, handedOffBy: user.id },
    dedupeKey: `wd-payroll-handoff:${caseId}`,
  })

  return NextResponse.json(
    { caseId, handoff: { handedOffAt, handedOffBy: user.id } },
    { status: 201, headers: NO_STORE },
  )
}
