import "server-only"

import { createHash, randomUUID } from "node:crypto"
import { MAX_DOCUMENT_BYTES } from "@/lib/documents/validation"
import { createCaseEngine } from "@/lib/horizon/case"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { caseDocumentStoragePath, classifyCaseDocumentKind } from "./document"
import {
  detectCaseDocumentMime,
  isDirectUploadEnabled,
  judgeStoredObject,
  parseOwnedDocumentPath,
  validateDirectUploadRequest,
  type DirectUploadFailureCode,
  type InspectedObject,
} from "./direct-upload"

export const CASE_DOCUMENT_BUCKET = "source-documents"

export type PrepareDirectUploadResult =
  | { ok: true; error: null; path: string; token: string; signedUrl: string }
  | { ok: false; error: DirectUploadFailureCode }

export type FinalizeDirectUploadResult =
  | { ok: true; error: null }
  | { ok: false; error: DirectUploadFailureCode }

/**
 * Step 1 of the direct transport: authorize, validate the declared metadata and
 * issue a signed upload URL for exactly one object path.
 *
 * The authorization boundary is the same as the legacy path: `getMine` proves
 * the case belongs to the acting user, and the path is built server-side from
 * that user's id and case id (the shape the `source_documents` CHECK and the
 * bucket read policy require). The browser never chooses the folder. The token
 * is scoped by Supabase to this one path and `upsert: false`, so it cannot
 * overwrite an existing object. No storage RLS change is needed: uploading with
 * a signed token requires no `storage.objects` policy.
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
  const owned = await engine.repository.getMine(input.caseId)
  if (owned.error || !owned.data) return { ok: false, error: "CASE_NOT_FOUND" }

  const declared = validateDirectUploadRequest(input)
  if (!declared.ok) return { ok: false, error: declared.code }

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: "STORAGE_NOT_CONFIGURED" }

  const path = caseDocumentStoragePath({
    ownerId: engine.userId,
    caseId: input.caseId,
    documentId: randomUUID(),
    fileName: declared.value.name,
  })
  const signed = await admin.storage.from(CASE_DOCUMENT_BUCKET).createSignedUploadUrl(path, { upsert: false })
  if (signed.error || !signed.data) return { ok: false, error: "UPLOAD_FAILED" }
  return { ok: true, error: null, path, token: signed.data.token, signedUrl: signed.data.signedUrl }
}

/**
 * Step 2: the browser has uploaded; the server re-reads the stored object and
 * only then creates the `source_documents` row and the audit event.
 *
 * Any rejection removes the object, so a refused upload leaves nothing behind,
 * and is itself audited (reason code only, no content) for traceability. The
 * success audit has the same shape as the legacy path plus `transport`, so
 * downstream consumers (extraction, timeline) see an identical document.
 */
export async function finalizeDirectUpload(input: {
  caseId: unknown
  kind: unknown
  path: unknown
  mime: unknown
}): Promise<FinalizeDirectUploadResult> {
  if (!isDirectUploadEnabled()) return { ok: false, error: "DIRECT_UPLOAD_DISABLED" }
  if (typeof input.caseId !== "string" || input.caseId.length === 0) return { ok: false, error: "missing_case" }

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { ok: false, error: "UNAUTHORIZED" }
  const owned = await engine.repository.getMine(input.caseId)
  if (owned.error || !owned.data) return { ok: false, error: "CASE_NOT_FOUND" }

  // Untrusted echo from the browser: must be this user's, this case's folder.
  const parsed = parseOwnedDocumentPath(input.path, { ownerId: engine.userId, caseId: input.caseId })
  if (!parsed) return { ok: false, error: "UPLOAD_NOT_FOUND" }
  const path = input.path as string

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: "STORAGE_NOT_CONFIGURED" }
  const bucket = admin.storage.from(CASE_DOCUMENT_BUCKET)

  const read = await bucket.createSignedUrl(path, 60)
  if (read.error || !read.data) return { ok: false, error: "UPLOAD_NOT_FOUND" }

  let inspected: InspectedObject & { sha256: string }
  try {
    const response = await fetch(read.data.signedUrl)
    if (!response.ok || !response.body) return { ok: false, error: "UPLOAD_NOT_FOUND" }
    inspected = await inspectObjectStream(response.body, MAX_DOCUMENT_BYTES)
  } catch {
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  const reject = async (code: DirectUploadFailureCode): Promise<FinalizeDirectUploadResult> => {
    await bucket.remove([path])
    await engine.repository!.appendAudit(input.caseId as string, "document_intake_rejected", {
      transport: "direct",
      reason: code,
    })
    return { ok: false, error: code }
  }

  const verdict = judgeStoredObject(inspected, input.mime)
  if (!verdict.ok) return reject(verdict.code)

  const inserted = await engine.repository.attachSourceDocument({
    caseId: input.caseId,
    path,
    mime: verdict.mime,
    sizeBytes: verdict.sizeBytes,
    sha256: inspected.sha256,
  })
  if (inserted.error || !inserted.data) {
    // A duplicate finalize hits the unique `path`; the first row stays, so do
    // not delete the object in that case.
    if (inserted.error && /duplicate|unique/i.test(inserted.error)) return { ok: false, error: "UPLOAD_FAILED" }
    await bucket.remove([path])
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  const audited = await engine.repository.appendAudit(input.caseId, "document_intake_added", {
    document_id: inserted.data.id,
    input_type: classifyCaseDocumentKind(input.kind, verdict.mime),
    mime: verdict.mime,
    size_bytes: verdict.sizeBytes,
    sha256: inserted.data.sha256,
    transport: "direct",
  })
  if (audited.error) {
    await bucket.remove([path])
    await admin.from("source_documents").delete().eq("id", inserted.data.id).eq("owner_id", engine.userId)
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  return { ok: true, error: null }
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
