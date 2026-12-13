/**
 * Document Center: documents the employer shares with one worker (contract,
 * annex, tariff contract, policy, payslip, certificate) and the worker's
 * receipt confirmation. Pure rules; the server module does the I/O.
 */

export const SHARED_DOCUMENT_KINDS = ["contract", "annex", "tariff", "policy", "payslip", "certificate", "other"] as const
export type SharedDocumentKind = (typeof SHARED_DOCUMENT_KINDS)[number]

export function isSharedDocumentKind(value: unknown): value is SharedDocumentKind {
  return typeof value === "string" && (SHARED_DOCUMENT_KINDS as readonly string[]).includes(value)
}

export type SharedDocumentStatus = "acknowledged" | "pending" | "info"

/** "info": shared without a receipt request (e.g. a payslip). */
export function sharedDocumentStatus(row: { requiresAck: boolean; acknowledgedAt: string | null }): SharedDocumentStatus {
  if (row.acknowledgedAt) return "acknowledged"
  return row.requiresAck ? "pending" : "info"
}

export type ShareInputError = "CASE_INVALID" | "TITLE_INVALID" | "KIND_INVALID" | "FILE_REQUIRED"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Reads the multipart form of a share. The file itself is validated by the intake rules. */
export function parseShareForm(form: FormData):
  | { ok: true; caseId: string; title: string; kind: SharedDocumentKind; requiresAck: boolean; file: File }
  | { ok: false; error: ShareInputError } {
  const caseId = form.get("caseId")
  if (typeof caseId !== "string" || !UUID.test(caseId)) return { ok: false, error: "CASE_INVALID" }
  const rawTitle = form.get("title")
  const title = typeof rawTitle === "string" ? rawTitle.replace(/\s+/g, " ").trim() : ""
  if (title.length < 1 || title.length > 200) return { ok: false, error: "TITLE_INVALID" }
  const kind = form.get("kind") ?? "other"
  if (!isSharedDocumentKind(kind)) return { ok: false, error: "KIND_INVALID" }
  const file = form.get("file")
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "FILE_REQUIRED" }
  return { ok: true, caseId, title, kind, requiresAck: form.get("requiresAck") !== "false", file }
}

/** Open receipt confirmations, for the worker's feed and badge. */
export function pendingReceipts(rows: ReadonlyArray<{ requiresAck: boolean; acknowledgedAt: string | null }>): number {
  return rows.filter((row) => sharedDocumentStatus(row) === "pending").length
}
