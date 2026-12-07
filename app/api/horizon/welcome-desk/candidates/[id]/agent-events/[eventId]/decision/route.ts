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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; eventId: string }> },
) {
  const { id: candidateId, eventId } = await params
  if (!UUID.test(candidateId) || !UUID.test(eventId)) {
    return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_INVALID" }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`candidate-agent-decision:${user.id}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const auth = await authorizeCandidateHiringAccess(supabase, user.id, candidateId)
  if (auth.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (auth.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  if (auth.kind === "not_found") return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const decision = body?.decision
  if (decision !== "approve" && decision !== "reject") {
    return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_INVALID" }, { status: 400 })
  }

  const admin = createAdminClient() ?? supabase
  const { data: sourceEvent, error: sourceError } = await admin
    .from("welcome_desk_candidate_agent_events")
    .select("id, candidate_id, organization_id, event_type, idempotency_key, evidence")
    .eq("id", eventId)
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
    .maybeSingle()
  if (sourceError) {
    return NextResponse.json(
      { code: TABLE_MISSING(sourceError) ? "CANDIDATE_AGENT_EVENTS_NOT_CONFIGURED" : "CANDIDATE_AGENT_EVENTS_UNAVAILABLE" },
      { status: 503 },
    )
  }
  if (!sourceEvent) return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_NOT_FOUND" }, { status: 404 })
  if (sourceEvent.event_type !== "review_requested") {
    return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_NOT_APPROVABLE" }, { status: 409 })
  }

  // Single terminal decision per review request: reject conflicting approve/reject.
  const { data: existingDecisions, error: decisionsError } = await admin
    .from("welcome_desk_candidate_agent_events")
    .select("id, event_type, idempotency_key, candidate_id, organization_id, actor_id, source, confidence, evidence, action, approval, outcome, created_at")
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
    .in("event_type", ["review_approved", "review_rejected"])
    .contains("action", { source_event_id: sourceEvent.id })
    .limit(5)
  if (decisionsError) {
    return NextResponse.json(
      { code: TABLE_MISSING(decisionsError) ? "CANDIDATE_AGENT_EVENTS_NOT_CONFIGURED" : "CANDIDATE_AGENT_EVENTS_UNAVAILABLE" },
      { status: 503 },
    )
  }
  const terminal = (existingDecisions ?? [])[0] as { id: string; event_type: string } | undefined
  if (terminal) {
    const same = (decision === "approve" && terminal.event_type === "review_approved") || (decision === "reject" && terminal.event_type === "review_rejected")
    if (same) return NextResponse.json({ event: terminal, duplicate: true }, { status: 200 })
    return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_CONFLICT", existingEventType: terminal.event_type }, { status: 409 })
  }

  const eventType = decision === "approve" ? "review_approved" : "review_rejected"
  // Decision-neutral key enforces one terminal decision per review request.
  const idempotencyKey = `review_decision:${sourceEvent.id}`
  const now = new Date().toISOString()
  const { data, error } = await admin
    .from("welcome_desk_candidate_agent_events")
    .insert({
      candidate_id: candidateId,
      organization_id: auth.organizationId,
      actor_id: user.id,
      event_type: eventType,
      idempotency_key: idempotencyKey,
      source: "human_review",
      confidence: 1,
      evidence: sourceEvent.evidence ?? {},
      action: {
        type: "human_decision",
        decision,
        source_event_id: sourceEvent.id,
        auto_reject: false,
        auto_stage_advance: false,
      },
      approval: {
        required: true,
        decision,
        approved_by: user.id,
        approved_at: now,
      },
      outcome: {
        status: decision === "approve" ? "approved_for_human_next_step" : "rejected_by_human_review",
        candidate_stage_changed: false,
      },
    })
    .select("id, candidate_id, organization_id, actor_id, event_type, idempotency_key, source, confidence, evidence, action, approval, outcome, created_at")
    .maybeSingle()

  if (error) {
    if (error.code === "23505") {
      const existing = await admin
        .from("welcome_desk_candidate_agent_events")
        .select("id, candidate_id, organization_id, actor_id, event_type, idempotency_key, source, confidence, evidence, action, approval, outcome, created_at")
        .eq("candidate_id", candidateId)
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle()
      if (existing.data) {
        const same = existing.data.event_type === eventType
        if (same) return NextResponse.json({ event: existing.data, duplicate: true }, { status: 200 })
        return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_CONFLICT", existingEventType: existing.data.event_type }, { status: 409 })
      }
      return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_CONFLICT" }, { status: 409 })
    }
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_AGENT_EVENTS_NOT_CONFIGURED" : "CANDIDATE_AGENT_EVENT_CREATE_FAILED" },
      { status: 503 },
    )
  }
  if (!data) return NextResponse.json({ code: "CANDIDATE_AGENT_EVENT_CREATE_FAILED" }, { status: 503 })

  const recipients = await listOrgAdminRecipients(auth.organizationId)
  await dispatchWelcomeDeskNotification({
    organizationId: auth.organizationId,
    candidateId,
    recipientUserIds: recipients,
    kind: "review_decided",
    title: decision === "approve" ? "Welcome Desk: review approved" : "Welcome Desk: review rejected",
    body: `A human ${decision} decision was recorded for candidate ${candidateId}. No candidate stage was changed automatically.`,
    payload: { candidateId, eventId: data.id, sourceEventId: sourceEvent.id, decision, candidateStageChanged: false },
    dedupeKey: `wd-review-decision:${data.id}`,
  }).catch(() => null)

  // IMPORTANT: no candidate stage mutation here. Human decision is recorded only.
  return NextResponse.json({ event: data, duplicate: false }, { status: 201 })
}
