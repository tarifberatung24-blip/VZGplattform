import type { SupabaseClient } from "@supabase/supabase-js"
import type { MissingInformation } from "../contract"
import { CASE_LETTER_FACT_KEY } from "@/lib/letters/stored"
import { LETTER_EXPLANATION_KIND, readStoredLetterExplanation, UUID_PATTERN, type StoredLetterExplanation } from "@/lib/letters/explanation"
import { buildCaseContext, type CaseContext } from "../../ai/context"
import { deriveMissingInformation } from "../missing-info"
import { CaseTasksRepository } from "./tasks"
import { fail, ok, type RepoResult } from "./shared"

/** A letter explained in a case: what the explainer made of it, and the text it read. */
export type CaseLetterMaterial = {
  documentId: string
  explanation: StoredLetterExplanation["explanation"]
  locale: StoredLetterExplanation["locale"]
  /** The OCR / text-layer reading kept with the document (clipped); empty when none is kept. */
  text: string
}

const LETTER_TEXT_MAX = 6000

export class CaseContextRepository extends CaseTasksRepository {
  /**
   * The letters explained in this conversation, for the case assistant: the stored
   * explanation (`document_analysis_results`) and the reading kept with the document
   * (`documents.extracted_text`). The letters are found through the
   * `letter_document_id` facts the chat files; both reads use the caller's own session
   * (own-row and household RLS), so another user's letter can never come back.
   */
  async loadLetterMaterial(caseId: string, limit = 3): Promise<RepoResult<CaseLetterMaterial[]>> {
    const owned = await this.getMine(caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")
    const facts = await this.listFacts(caseId)
    if (facts.error) return fail(facts.error)
    const ids = [...new Set((facts.data ?? []).filter((fact) => fact.key === CASE_LETTER_FACT_KEY).map((fact) => fact.value))]
      .filter((id) => UUID_PATTERN.test(id))
      .slice(-limit)
    const db = this.client as unknown as SupabaseClient
    const material: CaseLetterMaterial[] = []
    for (const documentId of ids) {
      const analysis = await db
        .from("document_analysis_results")
        .select("result,created_at")
        .eq("document_id", documentId)
        .eq("user_id", this.userId)
        .eq("result->>kind", LETTER_EXPLANATION_KIND)
        .order("created_at", { ascending: false })
        .limit(1)
      const stored = Array.isArray(analysis.data) && analysis.data[0] ? readStoredLetterExplanation(analysis.data[0].result) : null
      if (!stored) continue
      const document = await db.from("documents").select("extracted_text").eq("id", documentId).maybeSingle()
      const text = typeof document.data?.extracted_text === "string" ? document.data.extracted_text.trim().slice(0, LETTER_TEXT_MAX) : ""
      material.push({ documentId, explanation: stored.explanation, locale: stored.locale, text })
    }
    return ok(material)
  }

  async getMissingInformation(caseId: string): Promise<RepoResult<MissingInformation>> {
    const owned = await this.getMine(caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")
    const facts = await this.listFacts(caseId)
    if (facts.error) return fail(facts.error)
    return ok(deriveMissingInformation(facts.data ?? [], owned.data.module))
  }

  /**
   * P7 persistent case context: everything the assistant is allowed to see,
   * assembled from the owner-scoped spine.
   *
   * Approval state is read from the stored hashes, so a draft whose content
   * changed after approval is reported as not approved rather than carrying a
   * stale approval forward.
   */
  async loadCaseContext(caseId: string): Promise<RepoResult<CaseContext>> {
    const owned = await this.getMine(caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")

    const profileClient = this.client as unknown as SupabaseClient
    const [facts, drafts, documents, missing, profile] = await Promise.all([
      this.listFacts(caseId),
      this.listDrafts(caseId),
      this.listDocuments(caseId),
      this.getMissingInformation(caseId),
      profileClient
        .from("profiles")
        .select("service_priorities,service_need_text")
        .eq("id", this.userId)
        .maybeSingle(),
    ])
    if (facts.error) return fail(facts.error)
    if (drafts.error) return fail(drafts.error)
    if (documents.error) return fail(documents.error)
    if (missing.error) return fail(missing.error)

    const profileData = profile.error
      ? null
      : (profile.data as unknown as { service_priorities?: unknown; service_need_text?: unknown } | null)
    const servicePriorities = Array.isArray(profileData?.service_priorities)
      ? profileData.service_priorities.filter((id): id is string => typeof id === "string")
      : []
    const serviceNeedText = typeof profileData?.service_need_text === "string" ? profileData.service_need_text : null

    const draftList = drafts.data ?? []
    const approvalChecks = await Promise.all(
      draftList.map(async (draft) => {
        const state = await this.getApprovalState(draft.id)
        return state.data?.approved ? draft.id : null
      }),
    )

    return ok(
      buildCaseContext({
        case: owned.data,
        // The letter link is plumbing for `loadLetterMaterial`, not something the person said.
        facts: (facts.data ?? []).filter((fact) => fact.key !== CASE_LETTER_FACT_KEY),
        drafts: draftList,
        missing: missing.data ?? null,
        approvedDraftIds: approvalChecks.filter((id): id is string => id !== null),
        documentCount: (documents.data ?? []).length,
        documentIds: (documents.data ?? []).map((document) => document.id),
        servicePriorities,
        serviceNeedText,
      }),
    )
  }
}
