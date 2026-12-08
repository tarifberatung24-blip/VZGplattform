import "server-only"

import { createHash, randomUUID } from "node:crypto"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { caseDocumentStoragePath, validateCaseDocumentFile, type CaseDocumentFailureCode } from "@/lib/horizon/intake/document"
import {
  ART9_CONSENT_VERSION,
  WELCOME_DESK_ART9_FACT,
  art9ConsentGiven,
  isInviteToken,
  isWelcomeDeskTitle,
  stepNeedsArt9,
  workerLanguageOf,
} from "./pilot"
import { findCaseInvite } from "./invite"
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

export type InviteFailure = "NOT_FOUND" | "STORAGE_NOT_CONFIGURED" | "ART9_CONSENT_REQUIRED" | CaseDocumentFailureCode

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

  const caseRow = await admin
    .from("cases")
    .select("id, owner_id, title, institution, conversation_locale")
    .eq("id", invite.caseId)
    .maybeSingle()
  if (caseRow.error || !caseRow.data || caseRow.data.owner_id !== invite.ownerId) return null
  if (!isWelcomeDeskTitle(caseRow.data.title)) return null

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

  if (stepNeedsArt9(input.step)) {
    // The only writer of the Art. 9 consent: this RPC sets the worker-origin
    // marker that the database guard requires. A direct insert is refused.
    const consent = await admin.rpc("welcome_desk_record_worker_art9_consent", {
      p_owner_id: invite.ownerId,
      p_case_id: invite.caseId,
      p_value: `${ART9_CONSENT_VERSION}|${new Date().toISOString()}`,
      p_evidence: ART9_CONSENT_VERSION,
    })
    if (consent.error) {
      // Deploy-order safety: before migration 20261209090000 the RPC does not
      // exist yet (PostgREST PGRST202 / Postgres 42883). Fall back to the previous
      // direct insert, which that migration's guard would refuse once applied.
      const missingRpc = consent.error.code === "PGRST202" || consent.error.code === "42883"
      if (!missingRpc) return { ok: false, error: "UPLOAD_FAILED" }
      const legacy = await admin.from("extracted_facts").insert({
        owner_id: invite.ownerId,
        case_id: invite.caseId,
        key: WELCOME_DESK_ART9_FACT,
        value: `${ART9_CONSENT_VERSION}|${new Date().toISOString()}`,
        source_type: "user",
        critical: false,
        evidence: ART9_CONSENT_VERSION,
      })
      if (legacy.error) return { ok: false, error: "UPLOAD_FAILED" }
    }
  }

  await admin.from("audit_events").insert({
    actor_id: invite.ownerId,
    case_id: invite.caseId,
    action: "document_intake_added",
    metadata: { document_id: inserted.data.id, step: input.step, via: "welcome_desk_invite", sha256 },
  })

  return { ok: true }
}
