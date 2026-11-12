import type { DocumentIntakeState } from "./document-service"
import type { DirectUploadFailureCode } from "./direct-upload"

export type SignedUploader = (input: {
  path: string
  token: string
  file: File
  contentType: string
}) => Promise<{ error: unknown | null }>

/**
 * Browser side of the direct transport: prepare -> upload to storage -> finalize.
 *
 * Returns `"fallback"` when the server reports the direct transport disabled,
 * so the caller can use the legacy multipart route and an env flip on either
 * side never strands a user. Every other failure is mapped to the existing
 * `DocumentIntakeState` codes the form already localizes.
 */
export async function uploadCaseDocumentDirect(input: {
  caseId: string
  kind: string
  file: File
  upload: SignedUploader
  fetchImpl?: typeof fetch
}): Promise<DocumentIntakeState | "fallback"> {
  const doFetch = input.fetchImpl ?? fetch
  const base = `/api/horizon/cases/${encodeURIComponent(input.caseId)}/documents`
  const mime = input.file.type

  const prepared = await postJson(doFetch, `${base}/upload-url`, {
    fileName: input.file.name,
    mime,
    sizeBytes: input.file.size,
  })
  // Disabled, or enabled before the pending-uploads migration is applied:
  // the legacy multipart route still works, so use it.
  if (prepared?.error === "DIRECT_UPLOAD_DISABLED" || prepared?.error === "DIRECT_UPLOAD_NOT_READY") return "fallback"
  if (!prepared?.ok || typeof prepared.path !== "string" || typeof prepared.token !== "string") {
    return toState(prepared?.error)
  }

  const uploaded = await input.upload({ path: prepared.path, token: prepared.token, file: input.file, contentType: mime })
  if (uploaded.error) return { error: "UPLOAD_FAILED", ok: false }

  const finalized = await postJson(doFetch, `${base}/finalize`, { path: prepared.path, kind: input.kind })
  if (finalized?.ok === true) return { error: null, ok: true }
  return toState(finalized?.error)
}

type JsonResult = { ok?: unknown; error?: DirectUploadFailureCode | null; path?: unknown; token?: unknown }

async function postJson(doFetch: typeof fetch, url: string, body: unknown): Promise<JsonResult | null> {
  try {
    const response = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    return (await response.json().catch(() => null)) as JsonResult | null
  } catch {
    return null
  }
}

function toState(error: DirectUploadFailureCode | null | undefined): DocumentIntakeState {
  switch (error) {
    case "missing_case":
    case "FILE_EMPTY":
    case "FILE_TOO_LARGE":
    case "FILE_TYPE_NOT_ALLOWED":
    case "FILE_INVALID_SIGNATURE":
    case "FILE_NAME_INVALID":
    case "CASE_NOT_FOUND":
    case "UNAUTHORIZED":
    case "STORAGE_NOT_CONFIGURED":
      return { error, ok: false }
    default:
      return { error: "UPLOAD_FAILED", ok: false }
  }
}
