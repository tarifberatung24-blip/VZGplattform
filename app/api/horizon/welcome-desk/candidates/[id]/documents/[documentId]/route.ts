import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { authorizeCandidateHiringAccess } from "@/lib/welcome-desk/candidate-server"
import { detectCandidateDocumentMime } from "@/lib/welcome-desk/candidate-documents"
import { runCandidateDocumentExtraction, sha256HexBytes } from "@/lib/welcome-desk/candidate-document-extraction"
import { dispatchWelcomeDeskNotification, listOrgAdminRecipients } from "@/lib/welcome-desk/notifications"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BUCKET = "welcome-desk-candidate-documents"
const TABLE_MISSING = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))
const MISSING_COLUMN = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42703" || /column .* does not exist/i.test(error.message ?? "")))

type Action = "mark_uploaded" | "verify" | "fail" | "extract"

const SELECT = "id, candidate_id, organization_id, document_kind, mime, size_bytes, sha256, storage_path, processing_status, safe_error_code, source_provenance, extraction_version, retention_until, paper_signed, human_verified_by, human_verified_at, human_verification_note, created_at, updated_at"
const SELECT_LEGACY = "id, candidate_id, organization_id, document_kind, mime, size_bytes, sha256, storage_path, processing_status, safe_error_code, source_provenance, extraction_version, retention_until, paper_signed, human_verified_by, human_verified_at, created_at, updated_at"
const IN_APP_ONLY_ADAPTERS = {
  webhook: { async send() { return false } },
  email: { async send() { return 0 } },
}

async function notifyCandidateAdmins(input: {
  organizationId: string
  candidateId: string
  kind: "document_status" | "review_requested"
  title: string
  body: string
  payload: Record<string, unknown>
  dedupeKey: string
}) {
  try {
    const recipientUserIds = await listOrgAdminRecipients(input.organizationId)
    const delivery = await dispatchWelcomeDeskNotification({ ...input, recipientUserIds }, IN_APP_ONLY_ADAPTERS)
    if (delivery.inApp.skipped) {
      console.error("[candidate-document] in-app notification skipped", { code: "IN_APP_NOTIFICATION_SKIPPED", kind: input.kind })
    }
  } catch {
    console.error("[candidate-document] in-app notification failed", { code: "IN_APP_NOTIFICATION_FAILED", kind: input.kind })
  }
}

async function downloadAndVerifyStorageObject(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  input: { storagePath: string; expectedSha256: string; expectedSizeBytes: number; expectedMime: string },
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; code: string; status: number }> {
  const downloaded = await admin.storage.from(BUCKET).download(input.storagePath)
  if (downloaded.error || !downloaded.data) {
    return { ok: false, code: "CANDIDATE_DOCUMENT_STORAGE_OBJECT_MISSING", status: 409 }
  }
  const bytes = new Uint8Array(await downloaded.data.arrayBuffer())
  if (bytes.byteLength !== input.expectedSizeBytes) {
    return { ok: false, code: "CANDIDATE_DOCUMENT_SIZE_MISMATCH", status: 409 }
  }
  const actualSha = await sha256HexBytes(bytes)
  if (actualSha.toLowerCase() !== input.expectedSha256.toLowerCase()) {
    return { ok: false, code: "CANDIDATE_DOCUMENT_HASH_MISMATCH", status: 409 }
  }
  // Blob.type is upload metadata and can be supplied by the client. Trust the file signature instead.
  const detectedMime = detectCandidateDocumentMime(bytes)
  if (!detectedMime || detectedMime !== input.expectedMime.toLowerCase()) {
    return { ok: false, code: "CANDIDATE_DOCUMENT_FILE_SIGNATURE_MISMATCH", status: 409 }
  }
  return { ok: true, bytes }
}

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
  if (action !== "mark_uploaded" && action !== "verify" && action !== "fail" && action !== "extract") {
    return NextResponse.json({ code: "CANDIDATE_DOCUMENT_INVALID" }, { status: 400 })
  }
  const verificationNote = typeof body?.verificationNote === "string" ? body.verificationNote.trim().slice(0, 500) : ""

  const admin = createAdminClient() ?? supabase

  const { data: existing, error: existingError } = await admin
    .from("welcome_desk_candidate_documents")
    .select("id, candidate_id, organization_id, document_kind, processing_status, paper_signed, storage_path, sha256, source_provenance, mime, size_bytes")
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

  // Server-side storage verification before uploaded/ready/extract.
  let verifiedBytes: Uint8Array | null = null
  if (action === "mark_uploaded" || action === "verify" || action === "extract") {
    const adminClient = createAdminClient()
    if (!adminClient) return NextResponse.json({ code: "CANDIDATE_DOCUMENT_STORAGE_UNAVAILABLE" }, { status: 503 })
    const verified = await downloadAndVerifyStorageObject(adminClient, {
      storagePath: existing.storage_path,
      expectedSha256: existing.sha256,
      expectedSizeBytes: existing.size_bytes,
      expectedMime: existing.mime,
    })
    if (!verified.ok) {
      await admin.from("welcome_desk_candidate_documents").update({ processing_status: "failed", safe_error_code: verified.code } as never)
        .eq("id", documentId).eq("candidate_id", candidateId).eq("organization_id", auth.organizationId)
      return NextResponse.json({ code: verified.code }, { status: verified.status })
    }
    verifiedBytes = verified.bytes
  }

  if (action === "extract") {
    if (!verifiedBytes) return NextResponse.json({ code: "CANDIDATE_DOCUMENT_CONTENT_REQUIRED" }, { status: 409 })
    const extraction = await runCandidateDocumentExtraction({
      documentId: existing.id,
      documentKind: existing.document_kind,
      sourceProvenance: existing.source_provenance,
      sha256: existing.sha256,
      mime: existing.mime,
      sizeBytes: existing.size_bytes,
      contentBytes: verifiedBytes,
    })
    const baseEvent = {
      candidate_id: candidateId,
      organization_id: auth.organizationId,
      actor_id: user.id,
      source: "candidate_document_extraction",
      confidence: extraction.confidence,
      evidence: {
        document_id: existing.id,
        document_kind: existing.document_kind,
        sha256: existing.sha256,
        source_provenance: existing.source_provenance,
        extraction_version: extraction.provenance.extractionVersion,
        extraction_mode: extraction.extractionMode,
        extracted_fields: extraction.extracted,
        model: extraction.model,
        extraction_source: extraction.source,
        verified_mime: extraction.provenance.verifiedMime,
        verified_size_bytes: extraction.provenance.verifiedSizeBytes,
        content_excerpt_hash: extraction.provenance.contentExcerptHash,
      },
    }
    await admin.from("welcome_desk_candidate_agent_events").insert({
      ...baseEvent,
      event_type: "document_extracted",
      idempotency_key: `document_extracted:${existing.id}:${extraction.provenance.extractionVersion}:${existing.sha256}`,
      action: { type: "extract", actor_role: auth.role, auto_reject: false, auto_stage_advance: false, content_verified: true },
      approval: null,
      outcome: { status: "extracted_pending_review" },
    } as never)
    const reviewKey = `review_decision:${existing.id}:${existing.sha256}`
    const review = await admin.from("welcome_desk_candidate_agent_events").insert({
      ...baseEvent,
      event_type: "review_requested",
      idempotency_key: `review_requested:extraction:${existing.id}:${existing.sha256}`,
      action: { type: "review_requested", reason: "document_extraction", requires_human_approval: true, auto_reject: false, auto_stage_advance: false, content_verified: true },
      approval: null,
      outcome: { status: "pending_human_review", candidate_stage_changed: false },
    } as never).select("id, candidate_id, organization_id, actor_id, event_type, idempotency_key, source, confidence, evidence, action, approval, outcome, created_at").maybeSingle()
    if (review.error && review.error.code !== "23505") {
      return NextResponse.json({ code: TABLE_MISSING(review.error) ? "CANDIDATE_AGENT_EVENTS_NOT_CONFIGURED" : "CANDIDATE_AGENT_EVENT_CREATE_FAILED" }, { status: 503 })
    }
    let reviewEvent = review.data
    if (!reviewEvent) {
      const existingReview = await admin.from("welcome_desk_candidate_agent_events")
        .select("id, candidate_id, organization_id, actor_id, event_type, idempotency_key, source, confidence, evidence, action, approval, outcome, created_at")
        .eq("candidate_id", candidateId).eq("idempotency_key", `review_requested:extraction:${existing.id}:${existing.sha256}`).maybeSingle()
      reviewEvent = existingReview.data ?? null
    }
    void reviewKey
    await notifyCandidateAdmins({
      organizationId: auth.organizationId,
      candidateId,
      kind: "review_requested",
      title: "Welcome Desk: document review requested",
      body: "A candidate document is ready for human review.",
      payload: { documentId: existing.id, eventId: reviewEvent?.id ?? null, eventType: "review_requested" },
      dedupeKey: `wd-document-review-requested:${existing.id}:${existing.sha256}`,
    })
    return NextResponse.json({ extraction, reviewEvent, candidateStageChanged: false }, { status: 200, headers: { "Cache-Control": "no-store" } })
  }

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
      ...(verificationNote ? { human_verification_note: verificationNote } : {}),
    }
  }

  const runUpdate = (select: string) => admin
    .from("welcome_desk_candidate_documents")
    .update(patch as never)
    .eq("id", documentId)
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
    .select(select)
    .maybeSingle()

  let { data, error } = await runUpdate(SELECT)
  if (error && MISSING_COLUMN(error) && "human_verification_note" in patch) {
    const { human_verification_note: _note, ...legacyPatch } = patch
    patch = legacyPatch
    ;({ data, error } = await runUpdate(SELECT_LEGACY))
  } else if (error && MISSING_COLUMN(error)) {
    ;({ data, error } = await runUpdate(SELECT_LEGACY))
  }
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_DOCUMENTS_NOT_CONFIGURED" : "CANDIDATE_DOCUMENT_UPDATE_FAILED" },
      { status: 503 },
    )
  }
  if (!data) return NextResponse.json({ code: "CANDIDATE_DOCUMENT_NOT_FOUND" }, { status: 404 })

  const eventType = action === "verify" ? "document_verified" : action === "mark_uploaded" ? "document_uploaded" : null
  if (eventType) {
    const doc = data as unknown as Record<string, unknown>
    const docId = String(doc.id ?? "")
    const docUpdatedAt = String(doc.updated_at ?? "")
    const idempotencyKey = `${eventType}:${docId}:${docUpdatedAt}`
    await admin.from("welcome_desk_candidate_agent_events").insert({
      candidate_id: candidateId,
      organization_id: auth.organizationId,
      actor_id: user.id,
      event_type: eventType,
      idempotency_key: idempotencyKey,
      source: "welcome_desk_candidate_documents",
      confidence: action === "verify" ? 1 : null,
      evidence: {
        document_id: String(doc.id ?? ""),
        document_kind: String(doc.document_kind ?? ""),
        sha256: String(doc.sha256 ?? ""),
        storage_path: String(doc.storage_path ?? ""),
        source_provenance: String(doc.source_provenance ?? ""),
        storage_verified: verifiedBytes ? true : false,
      },
      action: { type: action, actor_role: auth.role, verification_note: action === "verify" ? (verificationNote || null) : null },
      approval: action === "verify" ? { required: true, approved_by: user.id, approved_at: (doc.human_verified_at as string | null) ?? null } : null,
      outcome: { processing_status: String(doc.processing_status ?? "") },
    } as never)
  }

  const updatedDocument = data as unknown as Record<string, unknown>
  await notifyCandidateAdmins({
    organizationId: auth.organizationId,
    candidateId,
    kind: "document_status",
    title: "Welcome Desk: candidate document updated",
    body: `A candidate document status changed to ${String(updatedDocument.processing_status ?? "unknown")}.`,
    payload: { documentId: String(updatedDocument.id ?? ""), eventType: eventType ?? "document_status" },
    dedupeKey: `wd-candidate-document:${String(updatedDocument.id ?? documentId)}:${action}:${String(updatedDocument.updated_at ?? "unknown")}`,
  })

  return NextResponse.json({ document: data }, { status: 200, headers: { "Cache-Control": "no-store" } })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> },
) {
  const { id: candidateId, documentId } = await params
  if (!UUID.test(candidateId) || !UUID.test(documentId)) {
    return NextResponse.json({ code: "CANDIDATE_DOCUMENT_INVALID" }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`candidate-doc-delete:${user.id}`, { limit: 30, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const auth = await authorizeCandidateHiringAccess(supabase, user.id, candidateId)
  if (auth.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (auth.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  if (auth.kind === "not_found") return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  const admin = createAdminClient() ?? supabase
  const { data: existing, error: existingError } = await admin
    .from("welcome_desk_candidate_documents")
    .select("id, storage_path")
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

  if (createAdminClient()) {
    await createAdminClient()!.storage.from(BUCKET).remove([existing.storage_path])
  }

  const { error } = await admin
    .from("welcome_desk_candidate_documents")
    .delete()
    .eq("id", documentId)
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_DOCUMENTS_NOT_CONFIGURED" : "CANDIDATE_DOCUMENT_DELETE_FAILED" },
      { status: 503 },
    )
  }

  await admin.from("welcome_desk_candidate_agent_events").insert({
    candidate_id: candidateId,
    organization_id: auth.organizationId,
    actor_id: user.id,
    event_type: "document_deleted",
    idempotency_key: `document_deleted:${documentId}:${Date.now()}`,
    source: "welcome_desk_candidate_documents",
    confidence: 1,
    evidence: { document_id: documentId, storage_path: existing.storage_path },
    action: { type: "delete", actor_role: auth.role },
    approval: { required: true, approved_by: user.id, approved_at: new Date().toISOString() },
    outcome: { deleted: true },
  } as never)

  await notifyCandidateAdmins({
    organizationId: auth.organizationId,
    candidateId,
    kind: "document_status",
    title: "Welcome Desk: candidate document deleted",
    body: "A candidate document was deleted.",
    payload: { documentId, eventType: "document_deleted" },
    dedupeKey: `wd-candidate-document-deleted:${documentId}`,
  })

  return NextResponse.json({ deleted: true, documentId }, { status: 200, headers: { "Cache-Control": "no-store" } })
}
