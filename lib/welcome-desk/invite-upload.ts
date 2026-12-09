import "server-only"

import { createHash, randomUUID } from "node:crypto"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { caseDocumentStoragePath, validateCaseDocumentFile, type CaseDocumentFailureCode } from "@/lib/horizon/intake/document"
import {
  ART9_CONSENT_VERSION,
  WELCOME_DESK_ART9_FACT,
  art9ConsentGiven,
  hashInviteToken,
  isInviteToken,
  stepNeedsArt9,
  workerLanguageOf,
} from "./pilot"
import { findCaseInvite } from "./invite"
import { isWelcomeDeskScope, withModuleColumn } from "./case-module"
import { isChecklistStepKey, normalizeChecklistState, type ChecklistItemState, type ChecklistStepKey } from "./checklist"

const BUCKET = "source-documents"

export type InviteView = {
  caseId: string
  ownerId: string
  title: string
  institution: string | null
  language: ReturnType<typeof workerLanguageOf>
  checklist: ChecklistItemState[]
  art9OnFile: boolean
}

export type InviteFailure = "NOT_FOUND" | "STORAGE_NOT_CONFIGURED" | "ART9_CONSENT_REQUIRED" | "UPLOAD_LIMIT_REACHED" | CaseDocumentFailureCode

/**
 * Upper bound of documents on one case reachable through a worker link (audit L5).
 * A full onboarding needs roughly a dozen files; the cap stops a leaked link from
 * filling storage while leaving room for re-uploads.
 */
export const MAX_DOCUMENTS_PER_INVITED_CASE = 60

/**
 * Resolves a worker invite. The token is the secret; the database stores only
 * its hash. The lookup uses the service role because the worker is not the
 * case owner. A miss is the same answer as an expired or foreign token.
 */
export async function openInvite(token: string): Promise<InviteView | null> {
  if (!isInviteToken(token)) return null
  const admin = createAdminClient()
  if (!admin) return null
  const invite = await findCaseInvite(admin, token)
  if (!invite) return null

  const caseRow = await withModuleColumn<{ id: string; owner_id: string; title: string; institution: string | null; conversation_locale: string | null; module?: string | null }>((hasModule) =>
    admin
      .from("cases")
      .select(hasModule ? "id, owner_id, title, institution, conversation_locale, module" : "id, owner_id, title, institution, conversation_locale")
      .eq("id", invite.caseId)
      .maybeSingle() as unknown as PromiseLike<{ data: { id: string; owner_id: string; title: string; institution: string | null; conversation_locale: string | null; module?: string | null } | null; error: { code?: string | null; message?: string | null } | null }>,
  )
  if (caseRow.error || !caseRow.data || caseRow.data.owner_id !== invite.ownerId) return null
  if (!isWelcomeDeskScope(caseRow.data)) return null

  const steps = await admin
    .from("welcome_desk_checklist_items")
    .select("step_key, status, note, worker_language")
    .eq("case_id", caseRow.data.id)
    .eq("owner_id", caseRow.data.owner_id)
  const language = workerLanguageOf(
    (steps.data?.[0] as { worker_language?: string } | undefined)?.worker_language ?? caseRow.data.conversation_locale,
  )
  const items: ChecklistItemState[] = ((steps.data ?? []) as { step_key: string; status: string; note: string | null }[])
    .filter((row) => isChecklistStepKey(row.step_key))
    .map((row) => ({ key: row.step_key as ChecklistStepKey, status: row.status as ChecklistItemState["status"], note: row.note }))
  const consent = await admin
    .from("extracted_facts")
    .select("id")
    .eq("case_id", caseRow.data.id)
    .eq("owner_id", caseRow.data.owner_id)
    .eq("key", WELCOME_DESK_ART9_FACT)
    .limit(1)
  return {
    caseId: caseRow.data.id,
    ownerId: caseRow.data.owner_id,
    title: caseRow.data.title,
    institution: caseRow.data.institution,
    language,
    checklist: normalizeChecklistState(items),
    art9OnFile: Boolean(consent.data && consent.data.length > 0),
  }
}

/**
 * Stores a worker upload on the case owner's spine, using the same path and
 * file checks as the case document intake. Krankenkasse bytes are refused
 * until a separate Art. 9 consent is on the request.
 */
export async function saveInvitedDocument(input: {
  token: string
  step: string
  consent: unknown
  file: unknown
}): Promise<{ ok: true } | { ok: false; error: InviteFailure }> {
  if (!isChecklistStepKey(input.step)) return { ok: false, error: "FILE_NAME_INVALID" }
  if (stepNeedsArt9(input.step) && !art9ConsentGiven(input.consent)) {
    return { ok: false, error: "ART9_CONSENT_REQUIRED" }
  }
  const invite = await openInvite(input.token)
  if (!invite) return { ok: false, error: "NOT_FOUND" }
  if (!(input.file instanceof File)) return { ok: false, error: "FILE_EMPTY" }

  const validated = await validateCaseDocumentFile(input.file)
  if (!validated.ok) return { ok: false, error: validated.code }

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: "STORAGE_NOT_CONFIGURED" }

  const existing = await admin
    .from("source_documents")
    .select("id", { count: "exact", head: true })
    .eq("case_id", invite.caseId)
  if (existing.error) return { ok: false, error: "UPLOAD_FAILED" }
  if ((existing.count ?? 0) >= MAX_DOCUMENTS_PER_INVITED_CASE) return { ok: false, error: "UPLOAD_LIMIT_REACHED" }

  const documentId = randomUUID()
  const path = caseDocumentStoragePath({
    ownerId: invite.ownerId,
    caseId: invite.caseId,
    documentId,
    fileName: validated.value.name,
  })
  const bytes = Buffer.from(await input.file.arrayBuffer())
  const sha256 = createHash("sha256").update(bytes).digest("hex")
  const uploaded = await admin.storage.from(BUCKET).upload(path, bytes, {
    contentType: validated.value.mime,
    upsert: false,
  })
  if (uploaded.error) return { ok: false, error: "UPLOAD_FAILED" }

  const inserted = await admin.from("source_documents").insert({
    owner_id: invite.ownerId,
    case_id: invite.caseId,
    path,
    mime: validated.value.mime,
    size_bytes: validated.value.sizeBytes,
    sha256,
    status: "UPLOADED",
  }).select("id").single()
  if (inserted.error || !inserted.data) {
    await admin.storage.from(BUCKET).remove([path])
    return { ok: false, error: "UPLOAD_FAILED" }
  }

  // One Art. 9 consent fact per case (audit L5): a repeat upload does not add another row.
  if (stepNeedsArt9(input.step) && !invite.art9OnFile) {
    await admin.from("extracted_facts").insert({
      owner_id: invite.ownerId,
      case_id: invite.caseId,
      key: WELCOME_DESK_ART9_FACT,
      value: `${ART9_CONSENT_VERSION}|${new Date().toISOString()}`,
      source_type: "user",
      critical: false,
      evidence: ART9_CONSENT_VERSION,
    })
  }

  // `actor_id` must reference a user, and the worker has no account, so the case owner
  // stays the row's actor; the metadata names the real actor so the Decision Trail does
  // not read as an HR upload (audit M7).
  const audit = await admin.from("audit_events").insert({
    actor_id: invite.ownerId,
    case_id: invite.caseId,
    action: "document_intake_added",
    metadata: {
      document_id: inserted.data.id,
      step: input.step,
      via: "welcome_desk_invite",
      actor_type: "worker_invite",
      invite_token_hash: hashInviteToken(input.token),
      sha256,
    },
  })
  if (audit.error) console.error("[welcome-desk] audit insert failed for worker upload", audit.error.code ?? audit.error.message)

  return { ok: true }
}
