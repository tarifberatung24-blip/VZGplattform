import "server-only"

import { createHash, randomUUID } from "node:crypto"
import { MAX_DOCUMENT_BYTES } from "@/lib/documents/validation"
import { createCaseEngine } from "@/lib/horizon/case"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { caseDocumentStoragePath, classifyCaseDocumentKind } from "./document"
import {
  PENDING_UPLOAD_TTL_MS,
  PREPARE_RATE_LIMIT,
  detectCaseDocumentMime,
  isDirectUploadEnabled,
  judgeStoredObject,
  parseOwnedDocumentPath,
  validateDirectUploadRequest,
  type DirectUploadFailureCode,
  type InspectedObject,
} from "./direct-upload"

export const CASE_DOCUMENT_BUCKET = "source-documents"
const PENDING_TABLE = "pending_document_uploads"

export type PrepareDirectUploadResult =
  | { ok: true; error: null; path: string; token: string; signedUrl: string }
  | { ok: false; error: DirectUploadFailureCode; retryAfter?: number }

export type FinalizeDirectUploadResult =
  | { ok: true; error: null }
  | { ok: false; error: DirectUploadFailureCode }

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>
type Repository = NonNullable<Awaited<ReturnType<typeof createCaseEngine>>["repository"]>

/** The pending-uploads migration is not applied yet (table missing). */
function isMissingTable(error: { code?: string | null; message?: string } | null): boolean {
  if (!error) return false
  if (error.code === "42P01" || error.code === "PGRST205") return true
  const message = error.message ?? ""
  return /pending_document_uploads/.test(message) && /does not exist|schema cache/.test(message)
}

/**
 * Step 1 of the direct transport: authorize, rate-limit, validate the declared
 * metadata, record a pending upload, and issue a signed upload URL for exactly
 * that one object path.
 *
 * Authorization is the same as the legacy path: `getMine` proves the case
 * belongs to the acting user and the path is built server-side from that
 * user's id, case id and a fresh document id. The pending record binds that
 * path to the declared mime and size and expires with the signed URL (2 h);
 * finalize accepts nothing else. No storage RLS change is needed: uploading
 * with a signed token requires no `storage.objects` policy.
 */
export async function prepareDirectUpload(input: {
  caseId: unknown
  fileName: unknown
  mime: unknown
  sizeBytes: unknown
}): Promise<PrepareDirectUploadResult> {
  if (!isDirectUploadEnabled()) return { ok: false, error: "DIRECT_UPLOAD_DISABLED" }
  if (typeof input.caseId !== "string" || input.caseId.length === 0) return { ok: false, error: "missing_case" }

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { ok: false, error: "UNAUTHORIZED" }

  const rate = checkRateLimit(`horizon-direct-upload:prepare:user:${engine.userId}`, PREPARE_RATE_LIMIT)
  if (!rate.allowed) return { ok: false, error: "RATE_LIMITED", retryAfter: rate.retryAfter }

  const owned = await engine.repository.getMine(input.caseId)
  if (owned.error || !owned.data) return { ok: false, error: "CASE_NOT_FOUND" }

  const declared = validateDirectUploadRequest(input)
  if (!declared.ok) return { ok: false, error: declared.code }

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: "STORAGE_NOT_CONFIGURED" }

  const documentId = randomUUID()
  const path = caseDocumentStoragePath({
    ownerId: engine.userId,
    caseId: input.caseId,
    documentId,
    fileName: declared.value.name,
  })
  const now = Date.now()
  const recorded = await admin.from(PENDING_TABLE).insert({
    id: documentId,
    owner_id: engine.userId,
    case_id: input.caseId,
    path,
    declared_mime: declared.value.mime,
    declared_size_bytes: declared.value.sizeBytes,
    expires_at: new Date(now + PENDING_UPLOAD_TTL_MS).toISOString(),
  })
  if (recorded.error) {
    return { ok: false, error: isMissingTable(recorded.error) ? "DIRECT_UPLOAD_NOT_READY" : "UPLOAD_FAILED" }
  }

  const signed = await admin.storage.from(CASE_DOCUMENT_BUCKET).createSignedUploadUrl(path, { upsert: false })
  if (signed.error || !signed.data) {
    await admin.from(PENDING_TABLE).delete().eq("id", documentId).eq("owner_id", engine.userId)
    return { ok: false, error: "UPLOAD_FAILED" }
  }
  return { ok: true, error: null, path, token: signed.data.token, signedUrl: signed.data.signedUrl }
}

/**
 * Step 2: verify the uploaded object against the pending record, then create
 * the `source_documents` row and the audit event.
 *
 * Safety rules:
 *   * Only a path with a live pending record for this user + case is accepted;
 *     the declared mime/size come from that record, never from this request.
 *   * An object that already has a `source_documents` row is never deleted;
 *     a repeated finalize for it returns ok (idempotent).
 *   * A refused object is removed only when no row exists for it; every failed
 *     removal is logged and audited and left for the sweeper.
 *   * If the row is rolled back after `attachSourceDocument` (which audits
 *     `document_attached`), a compensating `document_detached` is audited.
 */
export async function finalizeDirectUpload(input: {
  caseId: unknown
  kind: unknown
  path: unknown
}): Promise<FinalizeDirectUploadResult> {
  if (!isDirectUploadEnabled()) return { ok: false, error: "DIRECT_UPLOAD_DISABLED" }
  if (typeof input.caseId !== "string" || input.caseId.length === 0) return { ok: false, error: "missing_case" }
  const caseId = input.caseId

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { ok: false, error: "UNAUTHORIZED" }
  const repository = engine.repository
  const userId = engine.userId
  const owned = await repository.getMine(caseId)
  if (owned.error || !owned.data) return { ok: false, error: "CASE_NOT_FOUND" }

  const parsed = parseOwnedDocumentPath(input.path, { ownerId: userId, caseId })
  if (!parsed) return { ok: false, error: "UPLOAD_NOT_FOUND" }
  const path = input.path as string

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: "STORAGE_NOT_CONFIGURED" }

  const pendingRead = await admin
    .from(PENDING_TABLE)
    .select("*")
    .eq("path", path)
    .eq("owner_id", userId)
    .eq("case_id", caseId)
    .maybeSingle()
  if (pendingRead.error) {
    return { ok: false, error: isMissingTable(pendingRead.error) ? "DIRECT_UPLOAD_NOT_READY" : "UPLOAD_FAILED" }
  }
  const pending = pendingRead.data
  // Not issued by prepare for this user + case: refuse, touch nothing.
  if (!pending || pending.id !== parsed.documentId) return { ok: false, error: "UPLOAD_NOT_FOUND" }

  // Already recorded (repeat finalize, or a lost response): idempotent ok,
  // and the object is never deleted.
  const existing = await findRecordedDocument(admin, path, userId)
  if (existing === "error") return { ok: false, error: "UPLOAD_FAILED" }
  if (existing) {
    if (pending.status !== "finalized") await markPending(admin, pending.id, "finalized", existing)
    return { ok: true, error: null }
  }
  if (pending.status === "finalizing") return { ok: false, error: "UPLOAD_IN_PROGRESS" }
  if (pending.status !== "pending") return { ok: false, error: "UPLOAD_NOT_FOUND" }
  if (Date.parse(pending.expires_at) <= Date.now()) return { ok: false, error: "UPLOAD_EXPIRED" }

  // Claim the record so two concurrent finalizes cannot both proceed.
  const claimed = await admin
    .from(PENDING_TABLE)
    .update({ status: "finalizing", updated_at: new Date().toISOString() })
    .eq("id", pending.id)
    .eq("status", "pending")
    .select("id")
  if (claimed.error) return { ok: false, error: "UPLOAD_FAILED" }
  if (!claimed.data || claimed.data.length === 0) return { ok: false, error: "UPLOAD_IN_PROGRESS" }

  const bucket = admin.storage.from(CASE_DOCUMENT_BUCKET)
  const cleanup = (reason: string) =>
    removeUnrecordedObject({ admin, repository, caseId, userId, path, documentId: pending.id, reason })

  const read = await bucket.createSignedUrl(path, 60)
  if (read.error || !read.data) {
    // Not uploaded (yet): release the claim so the client can retry until expiry.
    await markPending(admin, pending.id, "pending")
    return { ok: false, error: "UPLOAD_NOT_FOUND" }
  }

  let inspected: InspectedObject & { sha256: string }
  try {
    const response = await fetch(read.data.signedUrl)
    if (!response.ok || !response.body) {
      await markPending(admin, pending.id, "pending")
      return { ok: false, error: "UPLOAD_NOT_FOUND" }
    }
    inspected = await inspectObjectStream(response.body, MAX_DOCUMENT_BYTES)
  } catch {
    await markPending(admin, pending.id, "pending")
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  const verdict = judgeStoredObject(inspected, {
    mime: pending.declared_mime,
    sizeBytes: Number(pending.declared_size_bytes),
  })
  if (!verdict.ok) {
    const removed = await cleanup(verdict.code)
    await markPending(admin, pending.id, removed ? "rejected" : "pending")
    await repository.appendAudit(caseId, "document_intake_rejected", {
      transport: "direct",
      reason: verdict.code,
      pending_upload_id: pending.id,
    })
    return { ok: false, error: verdict.code }
  }

  const inserted = await repository.attachSourceDocument({
    caseId,
    path,
    mime: verdict.mime,
    sizeBytes: verdict.sizeBytes,
    sha256: inspected.sha256,
  })
  if (inserted.error || !inserted.data) {
    if (inserted.code === "23505") {
      // Unique `path`: a concurrent/earlier finalize recorded it. Idempotent ok.
      const recorded = await findRecordedDocument(admin, path, userId)
      if (recorded && recorded !== "error") {
        await markPending(admin, pending.id, "finalized", recorded)
        return { ok: true, error: null }
      }
      await markPending(admin, pending.id, "pending")
      return { ok: false, error: "UPLOAD_FAILED" }
    }
    const removed = await cleanup("insert_failed")
    await markPending(admin, pending.id, removed ? "rejected" : "pending")
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  const audited = await repository.appendAudit(caseId, "document_intake_added", {
    document_id: inserted.data.id,
    input_type: classifyCaseDocumentKind(input.kind, verdict.mime),
    mime: verdict.mime,
    size_bytes: verdict.sizeBytes,
    sha256: inserted.data.sha256,
    transport: "direct",
  })
  if (audited.error) {
    const deleted = await admin.from("source_documents").delete().eq("id", inserted.data.id).eq("owner_id", userId)
    if (deleted.error) {
      // The row stays, so the object must stay too; record it as finalized.
      console.error("[direct-upload] rollback of source_documents row failed", { documentId: inserted.data.id })
      await markPending(admin, pending.id, "finalized", inserted.data.id)
      return { ok: false, error: "UPLOAD_FAILED" }
    }
    // Compensates the `document_attached` event attachSourceDocument wrote.
    await repository.appendAudit(caseId, "document_detached", {
      document_id: inserted.data.id,
      reason: "intake_audit_failed",
      transport: "direct",
    })
    const removed = await cleanup("intake_audit_failed")
    await markPending(admin, pending.id, removed ? "rejected" : "pending")
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  await markPending(admin, pending.id, "finalized", inserted.data.id)
  return { ok: true, error: null }
}

async function findRecordedDocument(admin: AdminClient, path: string, ownerId: string): Promise<string | null | "error"> {
  const { data, error } = await admin
    .from("source_documents")
    .select("id")
    .eq("path", path)
    .eq("owner_id", ownerId)
    .maybeSingle()
  if (error) return "error"
  return data?.id ?? null
}

async function markPending(
  admin: AdminClient,
  id: string,
  status: "pending" | "finalized" | "rejected",
  sourceDocumentId?: string,
): Promise<void> {
  const patch: { status: typeof status; updated_at: string; source_document_id?: string } = {
    status,
    updated_at: new Date().toISOString(),
  }
  if (sourceDocumentId) patch.source_document_id = sourceDocumentId
  const { error } = await admin.from(PENDING_TABLE).update(patch).eq("id", id)
  if (error) console.error("[direct-upload] pending upload status update failed", { pendingUploadId: id, status })
}

/**
 * Removes an object only if no `source_documents` row references it, and
 * reports (log + audit) when storage refuses. Returns whether it is gone.
 */
async function removeUnrecordedObject(input: {
  admin: AdminClient
  repository: Repository
  caseId: string
  userId: string
  path: string
  documentId: string
  reason: string
}): Promise<boolean> {
  const recorded = await findRecordedDocument(input.admin, input.path, input.userId)
  if (recorded !== null) return false
  const { error } = await input.admin.storage.from(CASE_DOCUMENT_BUCKET).remove([input.path])
  if (!error) return true
  console.error("[direct-upload] storage cleanup failed", { pendingUploadId: input.documentId, reason: input.reason })
  await input.repository.appendAudit(input.caseId, "document_storage_cleanup_failed", {
    pending_upload_id: input.documentId,
    reason: input.reason,
    transport: "direct",
  })
  return false
}

/**
 * Hashes and measures an object without buffering it: memory stays at one
 * chunk plus the first 16 bytes, regardless of file size. Stops reading once
 * the size limit is exceeded (the verdict then refuses it as too large).
 */
export async function inspectObjectStream(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<InspectedObject & { sha256: string }> {
  const hash = createHash("sha256")
  const head = new Uint8Array(16)
  let headLength = 0
  let sizeBytes = 0
  const reader = body.getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.length === 0) continue
      if (headLength < head.length) {
        const take = Math.min(head.length - headLength, value.length)
        head.set(value.subarray(0, take), headLength)
        headLength += take
      }
      sizeBytes += value.length
      if (sizeBytes > maxBytes) {
        await reader.cancel()
        break
      }
      hash.update(value)
    }
  } finally {
    reader.releaseLock()
  }
  const leading = head.subarray(0, headLength)
  return { sizeBytes, head: leading, mime: detectCaseDocumentMime(leading), sha256: hash.digest("hex") }
}
