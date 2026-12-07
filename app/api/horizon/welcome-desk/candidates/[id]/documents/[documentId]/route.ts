import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { authorizeCandidateHiringAccess } from "@/lib/welcome-desk/candidate-server"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BUCKET = "welcome-desk-candidate-documents"
const TABLE_MISSING = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))

type Action = "mark_uploaded" | "verify" | "fail"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> },
) {
  const { id: candidateId, documentId } = await params
  if (!UUID.test(candidateId) || !UUID.test(documentId)) {
    return NextResponse.json({ code: "CANDIDATE_DOCUMENT_INVALID" }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`candidate-doc-action:${user.id}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const auth = await authorizeCandidateHiringAccess(supabase, user.id, candidateId)
  if (auth.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (auth.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  if (auth.kind === "not_found") return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const action = body?.action as Action | undefined
  if (action !== "mark_uploaded" && action !== "verify" && action !== "fail") {
    return NextResponse.json({ code: "CANDIDATE_DOCUMENT_INVALID" }, { status: 400 })
  }

  const admin = createAdminClient() ?? supabase

  const { data: existing, error: existingError } = await admin
    .from("welcome_desk_candidate_documents")
    .select("id, candidate_id, organization_id, document_kind, processing_status, paper_signed")
    .eq("id", documentId)
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
    .maybeSingle()
  if (existingError) {
    return NextResponse.json(
      { code: TABLE_MISSING(existingError) ? "CANDIDATE_DOCUMENTS_NOT_CONFIGURED" : "CANDIDATE_DOCUMENTS_UNAVAILABLE" },
      { status: 503 },
    )
  }
  if (!existing) return NextResponse.json({ code: "CANDIDATE_DOCUMENT_NOT_FOUND" }, { status: 404 })

  let patch: Record<string, unknown>
  if (action === "mark_uploaded") {
    patch = { processing_status: "uploaded", safe_error_code: null }
  } else if (action === "fail") {
    const safeErrorCode = typeof body?.safeErrorCode === "string" ? body.safeErrorCode.slice(0, 80) : "UPLOAD_FAILED"
    patch = { processing_status: "failed", safe_error_code: safeErrorCode }
  } else {
    // verify: human review gate. No automatic stage/rejection side effects.
    patch = {
      processing_status: "ready",
      paper_signed: existing.document_kind === "paper_signature" ? true : existing.paper_signed,
      human_verified_by: user.id,
      human_verified_at: new Date().toISOString(),
      safe_error_code: null,
    }
  }

  const { data, error } = await admin
    .from("welcome_desk_candidate_documents")
    .update(patch)
    .eq("id", documentId)
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
    .select("id, candidate_id, organization_id, document_kind, mime, size_bytes, sha256, storage_path, processing_status, safe_error_code, source_provenance, extraction_version, retention_until, paper_signed, human_verified_by, human_verified_at, created_at, updated_at")
    .maybeSingle()
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_DOCUMENTS_NOT_CONFIGURED" : "CANDIDATE_DOCUMENT_UPDATE_FAILED" },
      { status: 503 },
    )
  }
  if (!data) return NextResponse.json({ code: "CANDIDATE_DOCUMENT_NOT_FOUND" }, { status: 404 })

  // Record a tenant-scoped candidate agent event (evidence-linked, no auto decision).
  const eventType = action === "verify" ? "document_verified" : action === "mark_uploaded" ? "document_uploaded" : null
  if (eventType) {
    const idempotencyKey = `${eventType}:${data.id}:${data.updated_at}`
    await admin.from("welcome_desk_candidate_agent_events").insert({
      candidate_id: candidateId,
      organization_id: auth.organizationId,
      actor_id: user.id,
      event_type: eventType,
      idempotency_key: idempotencyKey,
      source: "welcome_desk_candidate_documents",
      confidence: action === "verify" ? 1 : null,
      evidence: {
        document_id: data.id,
        document_kind: data.document_kind,
        sha256: data.sha256,
        storage_path: data.storage_path,
        source_provenance: data.source_provenance,
      },
      action: { type: action, actor_role: auth.role },
      approval: action === "verify" ? { required: true, approved_by: user.id, approved_at: data.human_verified_at } : null,
      outcome: { processing_status: data.processing_status },
    })
  }

  return NextResponse.json({ document: data }, { status: 200, headers: { "Cache-Control": "no-store" } })
}
