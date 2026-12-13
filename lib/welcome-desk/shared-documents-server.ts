import "server-only"

import { createHash, randomUUID } from "node:crypto"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { caseDocumentStoragePath, validateCaseDocumentFile, type CaseDocumentFailureCode } from "@/lib/horizon/intake/document"
import { hashInviteToken } from "./pilot"
import { authorizeWelcomeDeskCase, type WelcomeDeskSupabaseClient } from "./server-access"
import { isWelcomeDeskStaffRole } from "./access"
import { isMissingTable } from "./training-server"
import type { SharedDocumentKind } from "./shared-documents"

const BUCKET = "source-documents"
const SELECT = "id, organization_id, case_id, owner_id, document_id, title, kind, requires_ack, shared_by, shared_at, acknowledged_at"

type Row = {
  id: string
  organization_id: string
  case_id: string
  owner_id: string
  document_id: string
  title: string
  kind: SharedDocumentKind
  requires_ack: boolean
  shared_by: string | null
  shared_at: string
  acknowledged_at: string | null
}

export type SharedDocument = {
  id: string
  title: string
  kind: SharedDocumentKind
  requiresAck: boolean
  sharedAt: string
  acknowledgedAt: string | null
}

export type ShareFailure =
  | "SHARE_NOT_CONFIGURED"
  | "SHARE_UNAVAILABLE"
  | "CASE_NOT_FOUND"
  | "CASE_FORBIDDEN"
  | "CASE_WITHOUT_ORGANIZATION"
  | "NOT_FOUND"
  | CaseDocumentFailureCode

function toDocument(row: Row): SharedDocument {
  return { id: row.id, title: row.title, kind: row.kind, requiresAck: row.requires_ack, sharedAt: row.shared_at, acknowledgedAt: row.acknowledged_at }
}

async function staffCase(supabase: WelcomeDeskSupabaseClient, userId: string, caseId: string) {
  const authorization = await authorizeWelcomeDeskCase(supabase, userId, caseId)
  if (authorization.kind === "unavailable") return { ok: false as const, error: "SHARE_UNAVAILABLE" as const }
  if (authorization.kind !== "allowed") return { ok: false as const, error: "CASE_NOT_FOUND" as const }
  if (!authorization.caseRecord.organization_id) return { ok: false as const, error: "CASE_WITHOUT_ORGANIZATION" as const }
  if (!authorization.role || !isWelcomeDeskStaffRole(authorization.role)) return { ok: false as const, error: "CASE_FORBIDDEN" as const }
  return { ok: true as const, caseRecord: authorization.caseRecord, organizationId: authorization.caseRecord.organization_id }
}

/** Staff: documents shared with one worker, newest first. RLS limits the rows to the staff's organizations. */
export async function listSharedDocuments(supabase: WelcomeDeskSupabaseClient, userId: string, caseId: string): Promise<{ ok: true; documents: SharedDocument[] } | { ok: false; error: ShareFailure }> {
  const access = await staffCase(supabase, userId, caseId)
  if (!access.ok) return access
  const result = await supabase.from("welcome_desk_shared_documents").select(SELECT).eq("case_id", caseId).order("shared_at", { ascending: false }).limit(200)
  if (result.error) return { ok: false, error: isMissingTable(result.error) ? "SHARE_NOT_CONFIGURED" : "SHARE_UNAVAILABLE" }
  return { ok: true, documents: ((result.data ?? []) as Row[]).map(toDocument) }
}

/**
 * Staff: stores the file on the worker's case (canonical source_documents and
 * bucket path) and shares it. The share row is written with the staff's own
 * client, so RLS decides the tenant; the file write uses the service role
 * because the case owner may be another staff member.
 */
export async function shareDocument(
  supabase: WelcomeDeskSupabaseClient,
  userId: string,
  input: { caseId: string; title: string; kind: SharedDocumentKind; requiresAck: boolean; file: File },
): Promise<{ ok: true; document: SharedDocument } | { ok: false; error: ShareFailure }> {
  const access = await staffCase(supabase, userId, input.caseId)
  if (!access.ok) return access
  const validated = await validateCaseDocumentFile(input.file)
  if (!validated.ok) return { ok: false, error: validated.code }
  const admin = createAdminClient()
  if (!admin) return { ok: false, error: "STORAGE_NOT_CONFIGURED" }

  const ownerId = access.caseRecord.owner_id
  const path = caseDocumentStoragePath({ ownerId, caseId: input.caseId, documentId: randomUUID(), fileName: validated.value.name })
  const bytes = Buffer.from(await input.file.arrayBuffer())
  const sha256 = createHash("sha256").update(bytes).digest("hex")
  const uploaded = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: validated.value.mime, upsert: false })
  if (uploaded.error) return { ok: false, error: "UPLOAD_FAILED" }

  const cleanup = async (documentId: string | null) => {
    if (documentId) await admin.from("source_documents").delete().eq("id", documentId).eq("owner_id", ownerId)
    await admin.storage.from(BUCKET).remove([path])
  }

  const document = await admin.from("source_documents").insert({
    owner_id: ownerId,
    case_id: input.caseId,
    path,
    mime: validated.value.mime,
    size_bytes: validated.value.sizeBytes,
    sha256,
    status: "UPLOADED",
  }).select("id").single()
  if (document.error || !document.data) {
    await cleanup(null)
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  const shared = await supabase.from("welcome_desk_shared_documents").insert({
    organization_id: access.organizationId,
    case_id: input.caseId,
    owner_id: ownerId,
    document_id: document.data.id,
    title: input.title,
    kind: input.kind,
    requires_ack: input.requiresAck,
  }).select(SELECT).single()
  if (shared.error || !shared.data) {
    await cleanup(document.data.id)
    return { ok: false, error: shared.error && isMissingTable(shared.error) ? "SHARE_NOT_CONFIGURED" : "SHARE_UNAVAILABLE" }
  }

  // audit_events.actor_id must be the case owner (FK to cases(id, owner_id));
  // the staff member who shared is named in the metadata.
  const audit = await admin.from("audit_events").insert({
    actor_id: ownerId,
    case_id: input.caseId,
    action: "document_intake_added",
    metadata: { document_id: document.data.id, via: "welcome_desk_employer_share", actor_type: "staff", staff_user_id: userId, shared_document_id: shared.data.id, kind: input.kind, sha256 },
  })
  if (audit.error) console.error("[welcome-desk] audit insert failed for shared document", audit.error.code ?? audit.error.message)

  return { ok: true, document: toDocument(shared.data as Row) }
}

/** Worker: what the employer shared with this case. Service role, pinned to the invite's case and owner. */
export async function listWorkerSharedDocuments(caseId: string, ownerId: string): Promise<SharedDocument[]> {
  const admin = createAdminClient()
  if (!admin) return []
  const result = await admin.from("welcome_desk_shared_documents").select(SELECT).eq("case_id", caseId).eq("owner_id", ownerId).order("shared_at", { ascending: false }).limit(200)
  if (result.error) return []
  return ((result.data ?? []) as Row[]).map(toDocument)
}

async function workerRow(caseId: string, ownerId: string, sharedId: string) {
  const admin = createAdminClient()
  if (!admin) return null
  const result = await admin.from("welcome_desk_shared_documents").select(SELECT).eq("id", sharedId).eq("case_id", caseId).eq("owner_id", ownerId).maybeSingle()
  if (result.error || !result.data) return null
  return { admin, row: result.data as Row }
}

/** Worker: a short-lived link to the file of one shared document. */
export async function workerSharedDocumentUrl(caseId: string, ownerId: string, sharedId: string, download: boolean): Promise<string | null> {
  const loaded = await workerRow(caseId, ownerId, sharedId)
  if (!loaded) return null
  const file = await loaded.admin.from("source_documents").select("path").eq("id", loaded.row.document_id).eq("case_id", caseId).eq("owner_id", ownerId).maybeSingle()
  if (file.error || !file.data) return null
  const signed = await loaded.admin.storage.from(BUCKET).createSignedUrl((file.data as { path: string }).path, 120, download ? { download: true } : undefined)
  return signed.error || !signed.data ? null : signed.data.signedUrl
}

/** Worker: confirms receipt once. A second confirmation keeps the first time. */
export async function acknowledgeSharedDocument(caseId: string, ownerId: string, sharedId: string, token: string): Promise<{ ok: true; acknowledgedAt: string } | { ok: false; error: "NOT_FOUND" | "UNAVAILABLE" }> {
  const loaded = await workerRow(caseId, ownerId, sharedId)
  if (!loaded) return { ok: false, error: "NOT_FOUND" }
  if (loaded.row.acknowledged_at) return { ok: true, acknowledgedAt: loaded.row.acknowledged_at }
  const now = new Date().toISOString()
  const updated = await loaded.admin.from("welcome_desk_shared_documents").update({ acknowledged_at: now }).eq("id", sharedId).is("acknowledged_at", null).select("acknowledged_at").maybeSingle()
  if (updated.error) return { ok: false, error: "UNAVAILABLE" }
  const acknowledgedAt = (updated.data as { acknowledged_at: string } | null)?.acknowledged_at ?? now
  const audit = await loaded.admin.from("audit_events").insert({
    actor_id: ownerId,
    case_id: caseId,
    action: "document_receipt_confirmed",
    metadata: { shared_document_id: sharedId, document_id: loaded.row.document_id, actor_type: "worker_invite", via: "welcome_desk_invite", invite_token_hash: hashInviteToken(token) },
  })
  if (audit.error) console.error("[welcome-desk] audit insert failed for receipt", audit.error.code ?? audit.error.message)
  return { ok: true, acknowledgedAt }
}
