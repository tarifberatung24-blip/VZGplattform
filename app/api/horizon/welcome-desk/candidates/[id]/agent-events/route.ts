import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { authorizeCandidateHiringAccess } from "@/lib/welcome-desk/candidate-server"
import { dispatchWelcomeDeskNotification, listOrgAdminRecipients } from "@/lib/welcome-desk/notifications"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABLE_MISSING = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: candidateId } = await params
  if (!UUID.test(candidateId)) return NextResponse.json({ code: "CANDIDATE_INVALID" }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const auth = await authorizeCandidateHiringAccess(supabase, user.id, candidateId)
  if (auth.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (auth.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  if (auth.kind === "not_found") return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  const { data, error } = await supabase
    .from("welcome_desk_candidate_agent_events")
    .select("id, candidate_id, organization_id, actor_id, event_type, idempotency_key, source, confidence, evidence, action, approval, outcome, created_at")
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false })
    .limit(100)
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_AGENT_EVENTS_NOT_CONFIGURED" : "CANDIDATE_AGENT_EVENTS_UNAVAILABLE" },
      { status: 503 },
    )
  }
  return NextResponse.json({ events: data ?? [] }, { status: 200, headers: { "Cache-Control": "no-store" } })
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: candidateId } = await params
  if (!UUID.test(candidateId)) return NextResponse.json({ code: "CANDIDATE_INVALID" }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`candidate-agent-event:${user.id}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const auth = await authorizeCandidateHiringAccess(supabase, user.id, candidateId)
  if (auth.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (auth.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  if (auth.kind === "not_found") return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const eventType = body?.eventType
  const idempotencyKey = typeof body?.idempotencyKey === "string" ? body.idempotencyKey.trim() : ""
  const source = typeof body?.source === "string" ? body.source.trim() : ""
  const confidence = body?.confidence === null || body?.confidence === undefined
    ? null
    : typeof body.confidence === "number" ? body.confidence : NaN
  const evidence = isRecord(body?.evidence) ? body.evidence : {}
  const action = isRecord(body?.action) ? body.action : {}

  // Only review_requested can be created via API. No auto-reject / no auto-advance.
  if (eventType !== "review_requested") {
    return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_INVALID" }, { status: 400 })
  }
  if (!idempotencyKey || idempotencyKey.length > 200 || !source || source.length > 200) {
    return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_INVALID" }, { status: 400 })
  }
  if (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)) {
    return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_INVALID" }, { status: 400 })
  }

  const admin = createAdminClient() ?? supabase
  const { data, error } = await admin
    .from("welcome_desk_candidate_agent_events")
    .insert({
      candidate_id: candidateId,
      organization_id: auth.organizationId,
      actor_id: user.id,
      event_type: "review_requested",
      idempotency_key: idempotencyKey,
      source,
      confidence,
      evidence,
      action: { ...action, requires_human_approval: true, auto_reject: false, auto_stage_advance: false },
      approval: null,
      outcome: { status: "pending_human_review" },
    })
    .select("id, candidate_id, organization_id, actor_id, event_type, idempotency_key, source, confidence, evidence, action, approval, outcome, created_at")
    .maybeSingle()

  if (error) {
    // Idempotent replay.
    if (error.code === "23505") {
      const existing = await admin
        .from("welcome_desk_candidate_agent_events")
        .select("id, candidate_id, organization_id, actor_id, event_type, idempotency_key, source, confidence, evidence, action, approval, outcome, created_at")
        .eq("candidate_id", candidateId)
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle()
      if (existing.data) return NextResponse.json({ event: existing.data, duplicate: true }, { status: 200 })
    }
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_AGENT_EVENTS_NOT_CONFIGURED" : "CANDIDATE_AGENT_EVENT_CREATE_FAILED" },
      { status: 503 },
    )
  }
  if (!data) return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_CREATE_FAILED" }, { status: 503 })

  // Best-effort notifications (in-app + pluggable email/webhook). No auto-decision.
  const recipients = await listOrgAdminRecipients(auth.organizationId)
  await dispatchWelcomeDeskNotification({
    organizationId: auth.organizationId,
    candidateId,
    recipientUserIds: recipients,
    kind: "review_requested",
    title: "Welcome Desk: review requested",
    body: `A candidate review was requested (${candidateId}). Human approval is required.`,
    payload: { candidateId, eventId: data.id, eventType: "review_requested" },
    dedupeKey: `wd-review-requested:${data.id}`,
  }).catch(() => null)

  return NextResponse.json({ event: data, duplicate: false }, { status: 201 })
}
