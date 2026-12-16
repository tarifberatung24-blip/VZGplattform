"use server"

import { randomUUID } from "node:crypto"
import { revalidatePath } from "next/cache"
import { createCaseEngine } from "@/lib/horizon/case"
import { deriveMissingInformation } from "@/lib/horizon/case/missing-info"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { caseDocumentStoragePath } from "@/lib/horizon/intake/document"
import { computeSha256 } from "@/lib/horizon/pdf/source"
import { generateLetterPdf } from "@/lib/horizon/pdf/letter-writer"
import { checkRecipient } from "@/lib/horizon/send/recipient"
import { isLocale, defaultLocale, type Locale } from "@/lib/i18n/dictionaries"
import { assessTerminationTiming, KUENDIGUNG_FACT_KEYS, readKuendigungFacts, type KuendigungTimingKind } from "./facts"
import { buildKuendigungLetter } from "./letter"
import { renderLetterBody, renderLetterSubject } from "./manifest"

const CASE_DOCUMENT_BUCKET = "source-documents"

export type KuendigungGenerationState = {
  status: string | null
  detail: string | null
}

export type ChatContractSyncResult =
  | { ok: true; caseId: string }
  | { ok: false; error: "unauthorized" | "case_not_found" | "facts_failed" | "failed" }

/**
 * Saves the edited chat contract fields as confirmed facts on the current case
 * (append-only, latest confirmed value wins) and records that the contract was
 * saved in the conversation. Uses the same Kündigung fact keys as the contract
 * linkage so the Kündigung flow reads what the user confirmed.
 */
export async function syncChatContractFields(input: {
  caseId?: string
  locale?: string
  title?: string
  contractId?: string
  addMessage?: boolean
  fields?: {
    provider?: string | null
    contractNumber?: string | null
    customerName?: string | null
    startDate?: string | null
    endDate?: string | null
    noticePeriod?: string | null
    cancellationDeadline?: string | null
  }
}): Promise<ChatContractSyncResult> {
  const caseId = typeof input?.caseId === "string" ? input.caseId : ""
  const locale: Locale = input?.locale === "de" ? "de" : "bg"
  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { ok: false, error: "unauthorized" }
  const owned = await engine.repository.getMine(caseId)
  if (owned.error || !owned.data) return { ok: false, error: "case_not_found" }

  const fields = input.fields ?? {}
  const entries: Array<{ key: string; value: string; critical: boolean }> = [
    { key: KUENDIGUNG_FACT_KEYS.provider, value: fields.provider?.trim() ?? "", critical: true },
    { key: KUENDIGUNG_FACT_KEYS.reference, value: fields.contractNumber?.trim() ?? "", critical: true },
    { key: KUENDIGUNG_FACT_KEYS.customerName, value: fields.customerName?.trim() ?? "", critical: false },
    { key: KUENDIGUNG_FACT_KEYS.startDate, value: fields.startDate?.trim() ?? "", critical: false },
    { key: KUENDIGUNG_FACT_KEYS.documentedEndDate, value: fields.endDate?.trim() ?? "", critical: false },
    { key: KUENDIGUNG_FACT_KEYS.noticePeriod, value: fields.noticePeriod?.trim() ?? "", critical: false },
  ].filter((entry) => entry.value.length > 0)

  if (entries.length > 0) {
    const existing = await engine.repository.listFacts(caseId)
    if (existing.error) return { ok: false, error: "failed" }
    const latestConfirmed = new Map<string, string>()
    for (const fact of existing.data ?? []) {
      if (fact.confirmedAt && fact.value.trim()) latestConfirmed.set(fact.key, fact.value.trim())
    }
    const changed = entries.filter((entry) => latestConfirmed.get(entry.key) !== entry.value)
    if (changed.length > 0) {
      const added = await engine.repository.addFacts(
        caseId,
        changed.map((entry) => ({
          key: entry.key,
          value: entry.value,
          critical: entry.critical,
          evidence: input.title?.trim() ? `Vertrag: ${input.title.trim()}` : undefined,
          confidence: 1,
        })),
      )
      if (added.error) return { ok: false, error: "facts_failed" }
      for (const fact of added.data ?? []) await engine.repository.confirmFact(fact.id)
    }
  }

  if (input.addMessage !== false) {
    const title = input.title?.trim() || fields.provider?.trim() || (locale === "de" ? "Vertrag" : "Договор")
    const content = locale === "de" ? `Vertrag gespeichert: ${title}` : `Договорът е запазен: ${title}`
    const message = await engine.repository.addMessage(caseId, { role: "assistant", locale, content })
    if (message.error) console.error("[kuendigung/chat] message_failed")
  }
  await engine.repository.appendAudit(caseId, "chat_contract_saved", {
    contract_id: input.contractId ?? null,
    fields: entries.map((entry) => entry.key),
  })
  return { ok: true, caseId }
}

type KuendigungDraftOutcome = {
  status:
    | "draft_created"
    | "unauthorized"
    | "case_not_found"
    | "not_ready"
    | "unsupported_characters"
    | "storage_unavailable"
    | "failed"
  detail: string | null
  draftId?: string
  subject?: string
  letter?: string
  recipient?: string | null
  timingKind?: KuendigungTimingKind
  timingDate?: string | null
  requiresUserVerification?: boolean
}

async function generateKuendigungDraft(input: {
  caseId: string
  locale: Locale
  recipientOverride?: string | null
}): Promise<KuendigungDraftOutcome> {
  const rawCaseId = input.caseId
  if (!rawCaseId) return { status: "case_not_found", detail: null }

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { status: "unauthorized", detail: null }
  const userId = engine.userId

  const owned = await engine.repository.getMine(rawCaseId)
  if (owned.error || !owned.data) return { status: "case_not_found", detail: null }

  const factsResult = await engine.repository.listFacts(input.caseId)
  if (factsResult.error) return { status: "failed", detail: factsResult.error }

  const rawFacts = (factsResult.data ?? []).map((fact) => ({
    key: fact.key,
    value: fact.value,
    confirmedAt: fact.confirmedAt,
    evidence: fact.evidence,
    critical: fact.critical,
  }))

  // The case's own missing-information state is authoritative: a draft is only
  // written when the module considers the inputs complete.
  const missing = deriveMissingInformation(rawFacts, "kuendigung")
  if (!missing.complete) {
    return { status: "not_ready", detail: missing.missingFactKeys.join(",") }
  }

  const facts = readKuendigungFacts(rawFacts)
  const today = new Date().toISOString().slice(0, 10)
  const timing = assessTerminationTiming({ facts, today })
  const letter = buildKuendigungLetter({ facts, timing, today, locale: "de" })
  const recipient = input.recipientOverride ?? letter.recipient

  const generatedAt = new Date().toISOString()
  const pdf = await generateLetterPdf({ body: letter.body, letterDateIso: today })
  if (!pdf.ok) return { status: "unsupported_characters", detail: pdf.detail }

  const outputSha256 = await computeSha256(pdf.bytes)

  const body = renderLetterBody({
    letterBody: letter.body,
    manifest: {
      caseId: input.caseId,
      generatedAt,
      facts,
      timing,
      outputSha256,
      timingRule: timing.rule,
    },
  })
  const subject = renderLetterSubject(facts)

  const admin = createAdminClient()
  if (!admin) return { status: "storage_unavailable", detail: null }

  const storagePath = caseDocumentStoragePath({
    ownerId: userId,
    caseId: input.caseId,
    documentId: randomUUID(),
    fileName: "Kuendigung.pdf",
  })

  const uploaded = await admin.storage
    .from(CASE_DOCUMENT_BUCKET)
    .upload(storagePath, pdf.bytes, { contentType: "application/pdf", upsert: false })
  if (uploaded.error) return { status: "failed", detail: uploaded.error.message }

  const saved = await engine.repository.saveDraft(input.caseId, {
    subject,
    body,
    recipient,
    // Provenance: produced by the engine's own rules, not by a model.
    model: "horizon-kuendigung-engine",
    promptVersion: "kuendigung-rules-v1",
  })
  if (saved.error || !saved.data) {
    await admin.storage.from(CASE_DOCUMENT_BUCKET).remove([storagePath])
    return { status: "failed", detail: saved.error }
  }

  const audited = await engine.repository.appendAudit(input.caseId, "letter_generated", {
    draft_id: saved.data.id,
    storage_path: storagePath,
    output_sha256: outputSha256,
    timing_kind: timing.kind,
    timing_rule: timing.rule,
    timing_date: timing.date,
    requires_user_verification: timing.requiresUserVerification,
    omitted_fact_keys: letter.omittedFactKeys,
  })
  if (audited.error) {
    await admin.storage.from(CASE_DOCUMENT_BUCKET).remove([storagePath])
    return { status: "failed", detail: audited.error }
  }

  revalidatePath(`/${input.locale}/guide/${input.caseId}`)
  return {
    status: "draft_created",
    detail: null,
    draftId: saved.data.id,
    subject,
    letter: letter.body,
    recipient,
    timingKind: timing.kind,
    timingDate: timing.date,
    requiresUserVerification: timing.requiresUserVerification,
  }
}

/**
 * P14 — prepare a Kündigung draft from confirmed facts.
 *
 * Kept as the existing case-panel action; it creates the deterministic draft and
 * PDF and leaves approval to the existing case flow.
 */
export async function prepareKuendigungDraft(
  _previous: KuendigungGenerationState,
  formData: FormData,
): Promise<KuendigungGenerationState> {
  const rawCaseId = formData.get("caseId")
  const rawLocale = formData.get("locale")
  const locale: Locale =
    typeof rawLocale === "string" && isLocale(rawLocale) ? rawLocale : defaultLocale
  const result = await generateKuendigungDraft({
    caseId: typeof rawCaseId === "string" ? rawCaseId : "",
    locale,
  })
  return { status: result.status, detail: result.detail }
}

export type ChatKuendigungResult =
  | {
      status: "ready"
      caseId: string
      draftId: string
      subject: string
      letter: string
      recipient: string | null
      timingKind: KuendigungTimingKind
      timingDate: string | null
      requiresUserVerification: boolean
    }
  | {
      status:
        | "invalid_recipient"
        | "unauthorized"
        | "case_not_found"
        | "not_ready"
        | "unsupported_characters"
        | "storage_unavailable"
        | "failed"
      detail?: string | null
    }

/**
 * Chat flow: sync the edited contract fields into the current case, build the
 * existing deterministic Kündigung draft, approve its exact content and return
 * the German text for the result card. Nothing is sent here.
 */
export async function prepareChatKuendigung(input: {
  caseId?: string
  locale?: string
  contractId?: string
  fields?: {
    provider?: string | null
    contractNumber?: string | null
    customerName?: string | null
    startDate?: string | null
    endDate?: string | null
    noticePeriod?: string | null
    cancellationDeadline?: string | null
  }
  recipient?: string | null
}): Promise<ChatKuendigungResult> {
  const caseId = typeof input?.caseId === "string" ? input.caseId : ""
  const locale: Locale = input?.locale === "de" ? "de" : "bg"
  if (!caseId) return { status: "case_not_found", detail: null }

  if (input.fields) {
    const synced = await syncChatContractFields({
      caseId,
      locale,
      fields: input.fields,
      addMessage: false,
    })
    if (!synced.ok) {
      if (synced.error === "unauthorized") return { status: "unauthorized", detail: null }
      if (synced.error === "case_not_found") return { status: "case_not_found", detail: null }
      return { status: "failed", detail: synced.error }
    }
  }

  let recipientOverride: string | null | undefined
  if (typeof input.recipient === "string" && input.recipient.trim()) {
    const checked = checkRecipient({ recipient: input.recipient, confirmed: true })
    if (!checked.ok) return { status: "invalid_recipient", detail: checked.code }
    recipientOverride = checked.to
  }

  const generated = await generateKuendigungDraft({ caseId, locale, recipientOverride })
  if (generated.status !== "draft_created" || !generated.draftId || typeof generated.letter !== "string" || typeof generated.subject !== "string") {
    return {
      status: generated.status as Exclude<ChatKuendigungResult["status"], "ready" | "invalid_recipient">,
      detail: generated.detail,
    }
  }

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { status: "unauthorized", detail: null }
  const approvalState = await engine.repository.getApprovalState(generated.draftId)
  if (approvalState.error) return { status: "failed", detail: approvalState.error }
  if (!approvalState.data?.approved) {
    const approved = await engine.repository.recordApproval(generated.draftId)
    if (approved.error) return { status: "failed", detail: approved.error }
  }

  const content = locale === "de"
    ? `Kündigung vorbereitet: ${generated.subject}`
    : `Предизвестието е изготвено: ${generated.subject}`
  const message = await engine.repository.addMessage(caseId, { role: "assistant", locale, content })
  if (message.error) console.error("[kuendigung/chat] message_failed")

  return {
    status: "ready",
    caseId,
    draftId: generated.draftId,
    subject: generated.subject,
    letter: generated.letter,
    recipient: generated.recipient ?? null,
    timingKind: generated.timingKind ?? "unconfirmed",
    timingDate: generated.timingDate ?? null,
    requiresUserVerification: generated.requiresUserVerification ?? true,
  }
}

export type ChatKuendigungSendPreparation =
  | { status: "ready"; caseId: string; draftId: string; recipient: string }
  | {
      status: "invalid_recipient" | "unauthorized" | "case_not_found" | "not_found" | "failed"
      detail?: string | null
    }

/**
 * Sets the explicit recipient for an already generated chat Kündigung draft,
 * saves it as a new immutable draft version, approves that exact content. The
 * existing SendPanel still requires the recipient and send confirmations.
 */
export async function updateChatKuendigungRecipient(input: {
  caseId?: string
  draftId?: string
  recipient?: string
}): Promise<ChatKuendigungSendPreparation> {
  const caseId = typeof input?.caseId === "string" ? input.caseId : ""
  const draftId = typeof input?.draftId === "string" ? input.draftId : ""
  const checked = checkRecipient({ recipient: input?.recipient, confirmed: true })
  if (!checked.ok) return { status: "invalid_recipient", detail: checked.code }
  if (!caseId || !draftId) return { status: "not_found", detail: null }

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { status: "unauthorized", detail: null }
  const owned = await engine.repository.getMine(caseId)
  if (owned.error || !owned.data) return { status: "case_not_found", detail: null }

  const drafts = await engine.repository.listDrafts(caseId)
  if (drafts.error) return { status: "failed", detail: drafts.error }
  const draft = (drafts.data ?? []).find(
    (entry) => entry.id === draftId && entry.model === "horizon-kuendigung-engine",
  )
  if (!draft) return { status: "not_found", detail: null }

  const saved = await engine.repository.saveDraft(caseId, {
    subject: draft.subject,
    body: draft.body,
    recipient: checked.to,
    model: "horizon-kuendigung-engine",
    promptVersion: "kuendigung-rules-v1",
  })
  if (saved.error || !saved.data) return { status: "failed", detail: saved.error }

  const approvalState = await engine.repository.getApprovalState(saved.data.id)
  if (approvalState.error) return { status: "failed", detail: approvalState.error }
  if (!approvalState.data?.approved) {
    const approved = await engine.repository.recordApproval(saved.data.id)
    if (approved.error) return { status: "failed", detail: approved.error }
  }
  return { status: "ready", caseId, draftId: saved.data.id, recipient: checked.to }
}
