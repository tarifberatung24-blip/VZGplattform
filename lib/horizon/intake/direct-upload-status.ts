import type { DirectUploadFailureCode } from "./direct-upload"

/** HTTP status for a direct-upload failure code (mirrors the legacy route). */
export function directUploadStatus(error: DirectUploadFailureCode): number {
  if (error === "UNAUTHORIZED") return 401
  if (error === "CASE_NOT_FOUND" || error === "missing_case" || error === "UPLOAD_NOT_FOUND") return 404
  if (error === "DIRECT_UPLOAD_DISABLED") return 409
  if (error === "STORAGE_NOT_CONFIGURED") return 503
  if (error === "UPLOAD_FAILED") return 502
  return 400
}
