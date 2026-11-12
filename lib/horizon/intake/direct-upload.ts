/**
 * P6 file intake, direct-to-storage transport (feature-flagged).
 *
 * The legacy transport streams the file through the Next.js server
 * (`POST /api/horizon/cases/[id]/documents`). The direct transport keeps the
 * bytes off the app server: the server authorizes and issues a one-object signed
 * upload URL, the browser uploads straight to Supabase Storage, and a finalize
 * call has the server re-read the stored object and enforce the same rules the
 * legacy path enforces (size, magic-byte MIME, owner/case path) before any
 * `source_documents` row or audit event exists.
 *
 * Everything in this file is pure so it can be tested without Supabase.
 */

import { MAX_DOCUMENT_BYTES, detectDocumentType, normalizeDocumentName, DocumentValidationError } from "../../documents/validation"
import {
  isCaseDocumentMime,
  type CaseDocumentFailureCode,
  type CaseDocumentMime,
} from "./document"

/**
 * One flag for both sides. `NEXT_PUBLIC_` so the client form can choose the
 * transport; the server routes check the same value and refuse when it is off,
 * so turning it off is a full rollback to the legacy transport.
 */
export function isDirectUploadEnabled(
  // Literal `process.env.NEXT_PUBLIC_…` access: Next.js inlines only that form
  // into the client bundle, so passing `process.env` itself would read nothing.
  value: string | undefined = process.env.NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS,
): boolean {
  return value === "1"
}

export type DirectUploadFailureCode =
  | CaseDocumentFailureCode
  | "missing_case"
  | "DIRECT_UPLOAD_DISABLED"
  | "DIRECT_UPLOAD_NOT_READY"
  | "RATE_LIMITED"
  | "UPLOAD_NOT_FOUND"
  | "UPLOAD_EXPIRED"
  | "UPLOAD_IN_PROGRESS"
  | "FILE_SIZE_MISMATCH"

/** Signed upload URLs are valid for 2 hours (Supabase); the record matches. */
export const PENDING_UPLOAD_TTL_MS = 2 * 60 * 60 * 1000

/** Per-user cap on issued upload URLs (in-memory, per instance). */
export const PREPARE_RATE_LIMIT = { limit: 20, windowMs: 10 * 60 * 1000 } as const

export type DirectUploadRequest = {
  name: string
  mime: CaseDocumentMime
  sizeBytes: number
}

/**
 * Validates what the browser declares before a signed URL is issued.
 *
 * This is a gate, not the integrity check: declared metadata is client-supplied.
 * The bucket's own `file_size_limit` / `allowed_mime_types` and the finalize
 * re-read are what make the stored object trustworthy.
 */
export function validateDirectUploadRequest(input: {
  fileName: unknown
  mime: unknown
  sizeBytes: unknown
}): { ok: true; value: DirectUploadRequest } | { ok: false; code: CaseDocumentFailureCode } {
  if (typeof input.sizeBytes !== "number" || !Number.isInteger(input.sizeBytes) || input.sizeBytes <= 0) {
    return { ok: false, code: "FILE_EMPTY" }
  }
  if (input.sizeBytes > MAX_DOCUMENT_BYTES) return { ok: false, code: "FILE_TOO_LARGE" }
  if (!isCaseDocumentMime(input.mime)) return { ok: false, code: "FILE_TYPE_NOT_ALLOWED" }
  if (typeof input.fileName !== "string") return { ok: false, code: "FILE_NAME_INVALID" }
  try {
    const name = normalizeDocumentName(input.fileName)
    return { ok: true, value: { name, mime: input.mime, sizeBytes: input.sizeBytes } }
  } catch (error) {
    if (error instanceof DocumentValidationError) return { ok: false, code: error.code }
    return { ok: false, code: "FILE_NAME_INVALID" }
  }
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"

/**
 * Accepts a path at finalize only if it is exactly the shape
 * `caseDocumentStoragePath` builds for THIS user and THIS case.
 *
 * The browser echoes the path back, so it is untrusted: a path in another
 * user's or case's folder, a nested folder, or a traversal sequence is refused
 * before the server touches storage with the service-role client.
 */
export function parseOwnedDocumentPath(
  path: unknown,
  scope: { ownerId: string; caseId: string },
): { documentId: string } | null {
  if (typeof path !== "string" || path.length > 400 || path.includes("..")) return null
  const parts = path.split("/")
  if (parts.length !== 3) return null
  const [owner, caseId, object] = parts
  if (owner !== scope.ownerId || caseId !== scope.caseId) return null
  const match = new RegExp(`^(${UUID})-[A-Za-z0-9._-]{1,120}$`, "i").exec(object)
  if (!match) return null
  return { documentId: match[1].toLowerCase() }
}

export type InspectedObject = {
  sizeBytes: number
  mime: CaseDocumentMime | null
  head: Uint8Array
}

/**
 * Decides whether a stored object may become a `source_documents` row.
 *
 * `declared` is the mime and size bound in the pending upload record at prepare
 * time (never the finalize request); the detected MIME from the leading bytes
 * must match it, which is the same guarantee the legacy
 * path gets from `validateDocument` (a text file named `.pdf` is refused).
 */
export function judgeStoredObject(
  inspected: InspectedObject,
  declared: { mime: unknown; sizeBytes: number },
):
  | { ok: true; mime: CaseDocumentMime; sizeBytes: number }
  | { ok: false; code: CaseDocumentFailureCode | "FILE_SIZE_MISMATCH" } {
  if (inspected.sizeBytes <= 0) return { ok: false, code: "FILE_EMPTY" }
  if (inspected.sizeBytes > MAX_DOCUMENT_BYTES) return { ok: false, code: "FILE_TOO_LARGE" }
  if (!isCaseDocumentMime(declared.mime)) return { ok: false, code: "FILE_TYPE_NOT_ALLOWED" }
  if (!inspected.mime || inspected.mime !== declared.mime) return { ok: false, code: "FILE_INVALID_SIGNATURE" }
  // Bound at prepare time: the object must be the file that was declared.
  if (inspected.sizeBytes !== declared.sizeBytes) return { ok: false, code: "FILE_SIZE_MISMATCH" }
  return { ok: true, mime: inspected.mime, sizeBytes: inspected.sizeBytes }
}

/** MIME from leading bytes, narrowed to what the case spine admits. */
export function detectCaseDocumentMime(head: Uint8Array): CaseDocumentMime | null {
  const type = detectDocumentType(head)
  return isCaseDocumentMime(type) ? type : null
}
