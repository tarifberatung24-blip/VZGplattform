"use server"

import { createCaseEngine } from "@/lib/horizon/case"
import { canApproveDraft } from "@/lib/horizon/case/release"
import { checkRecipient } from "@/lib/horizon/send/recipient"
import { CASE_LETTER_FACT_KEY, loadStoredLetterExplanation } from "@/lib/letters/stored"
import { UUID_PATTERN } from "@/lib/letters/explanation"
import { LETTER_REPLY_DRAFT_MODEL, replyDraftSubject } from "@/lib/letters/reply-draft"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { chatCaseTitle } from "@/lib/chat/turn"
import type { Locale } from "@/lib/i18n/dictionaries"

export type PrepareLetterReplyResult =
  | { status: "ready"; caseId: string; draftId: string; recipient: string }
  | {
      status:
        | "unauthorized"
        | "not_found"
        | "no_draft"
        | "invalid_recipient"
        | "not_ready"
        | "failed"
    }

/**
 * Hands the German reply draft of an explained letter into the existing case
 * draft + approval + send pipeline.
 *
 * Owner-scoped: the document must belong to the caller's household and the
 * explanation is read with the caller's own session. The draft content comes
 * from the stored explanation, never from the client; only the editable
 * recipient is taken from the request, validated and recorded as the draft's
 * recipient. The draft is approved at its exact content hash, while the send
 * pipeline still requires the separate recipient confirmation and explicit send
 * confirmation before any message leaves.
 */
export async function prepareLetterReplyDraft(input: {
  documentId?: string
  caseId?: string | null
  recipient?: string
  locale?: string
}): Promise<PrepareLetterReplyResult> {
  const documentId = typeof input?.documentId === "string" ? input.documentId : ""
  if (!UUID_PATTERN.test(documentId)) return { status: "not_found" }

  const locale: Locale = input?.locale === "de" ? "de" : "bg"
  const rawRecipient = typeof input?.recipient === "string" ? input.recipient.trim() : ""
  const checked = checkRecipient({ recipient: rawRecipient, confirmed: true })
  if (!checked.ok) return { status: "invalid_recipient" }
  const recipient = checked.to

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return { status: "unauthorized" }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || user.id !== engine.userId) return { status: "unauthorized" }

  let householdId: string
  try {
    householdId = await ensureHousehold(supabase)
  } catch {
    return { status: "failed" }
  }

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select("id")
    .eq("id", documentId)
    .eq("household_id", householdId)
    .maybeSingle()
  if (documentError) return { status: "failed" }
  if (!document) return { status: "not_found" }

  const stored = await loadStoredLetterExplanation(supabase, { documentId, userId: engine.userId, locale })
  if (stored.error) return { status: "failed" }
  if (!stored.data) return { status: "not_found" }
  const explanation = stored.data.explanation
  const body = explanation.replyDraftDe?.trim()
  if (!body) return { status: "no_draft" }

  const subject = replyDraftSubject({ subject: explanation.subject, senderName: explanation.senderName })

  let caseId: string
  if (typeof input.caseId === "string" && input.caseId.length > 0) {
    if (!UUID_PATTERN.test(input.caseId)) return { status: "not_found" }
    const owned = await engine.repository.getMine(input.caseId)
    if (owned.error || !owned.data) return { status: "not_found" }
    caseId = owned.data.id
  } else {
    const linked = await engine.repository.findCaseByFact(CASE_LETTER_FACT_KEY, documentId)
    if (linked.error) return { status: "failed" }
    if (linked.data) {
      caseId = linked.data.id
    } else {
      const created = await engine.repository.createCase({
        title: chatCaseTitle(explanation.subject || explanation.senderName || "Brief"),
        module: "general",
        intent: "explanation",
        uiLocale: locale,
        conversationLocale: locale,
      })
      if (created.error || !created.data) return { status: "failed" }
      caseId = created.data.id
    }
  }

  const linkedFact = await engine.repository.addFacts(caseId, [
    { key: CASE_LETTER_FACT_KEY, value: documentId, idempotencyKey: `letter-link:${caseId}:${documentId}` },
  ])
  if (linkedFact.error) console.error("[letters/reply-draft] link_failed")

  const drafts = await engine.repository.listDrafts(caseId)
  if (drafts.error) return { status: "failed" }
  let draft = (drafts.data ?? []).find(
    (candidate) =>
      candidate.model === LETTER_REPLY_DRAFT_MODEL &&
      candidate.subject === subject &&
      candidate.body === body &&
      (candidate.recipient ?? null) === recipient,
  ) ?? null

  if (!draft) {
    const saved = await engine.repository.saveDraft(caseId, {
      subject,
      body,
      recipient,
      model: LETTER_REPLY_DRAFT_MODEL,
      promptVersion: "letter-reply-v1",
    })
    if (saved.error || !saved.data) return { status: "failed" }
    draft = saved.data
  }

  const approvalState = await engine.repository.getApprovalState(draft.id)
  if (approvalState.error) return { status: "failed" }
  if (!approvalState.data?.approved) {
    const missing = await engine.repository.getMissingInformation(caseId)
    if (missing.error) return { status: "failed" }
    const gate = canApproveDraft({ draft, missing: missing.data ?? null })
    if (!gate.allowed) return { status: "not_ready" }
    const approved = await engine.repository.recordApproval(draft.id)
    if (approved.error) return { status: "failed" }
  }

  return { status: "ready", caseId, draftId: draft.id, recipient }
}
