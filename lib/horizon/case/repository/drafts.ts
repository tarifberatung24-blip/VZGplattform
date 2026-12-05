import type { CaseApproval, CaseDraft, DraftReviewStatus } from "../contract"
import { buildApprovalPayload, computeContentHash, isApprovalValid } from "../approval"
import { CaseMessagesRepository } from "./messages"
import { fail, mapDraft, ok, type ApprovalRow, type DraftRow, type NewDraftInput, type RepoResult } from "./shared"

export class CaseDraftsRepository extends CaseMessagesRepository {
  /**
   * Stores a new immutable draft version. The content hash binds the draft to
   * its approval; the facts hash binds it to the inputs used to generate it.
   */
  async saveDraft(caseId: string, input: NewDraftInput): Promise<RepoResult<CaseDraft>> {
    const owned = await this.getMine(caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")

    const facts = await this.listFacts(caseId)
    if (facts.error) return fail(facts.error)
    const confirmed = (facts.data ?? []).filter((fact) => fact.confirmedAt)
    const inputFactsHash = await computeContentHash(
      JSON.stringify(confirmed.map((fact) => [fact.key, fact.value]).sort()),
    )
    const contentHash = await computeContentHash(
      buildApprovalPayload({
        subject: input.subject,
        body: input.body,
        recipient: input.recipient ?? null,
      }),
    )

    const latest = await this.client
      .from("correspondence_drafts")
      .select("version")
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle()
    if (latest.error) return fail(latest.error.message)

    const { data, error } = await this.client
      .from("correspondence_drafts")
      .insert({
        owner_id: this.userId,
        case_id: caseId,
        version: (latest.data?.version ?? 0) + 1,
        subject_de: input.subject,
        body_de: input.body,
        recipient: input.recipient ?? null,
        model: input.model,
        prompt_version: input.promptVersion,
        input_facts_hash: inputFactsHash,
        content_hash: contentHash,
      })
      .select("*")
      .single()
    if (error) return fail(error.message)
    await this.appendAudit(caseId, "draft_saved", { draftId: data.id, version: data.version })
    // A saved draft is the artefact `draft_ready` names. Forward-only, so the
    // send record this method also stores cannot pull a sent case back.
    await this.advanceTo(caseId, "draft_ready")
    return ok(mapDraft(data))
  }

  async listDrafts(caseId: string): Promise<RepoResult<CaseDraft[]>> {
    const { data, error } = await this.client
      .from("correspondence_drafts")
      .select("*")
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .order("version", { ascending: false })
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapDraft))
  }

  async setDraftReviewStatus(
    draftId: string,
    status: DraftReviewStatus,
  ): Promise<RepoResult<CaseDraft>> {
    const { data, error } = await this.client
      .from("correspondence_drafts")
      .update({ review_status: status })
      .eq("id", draftId)
      .eq("owner_id", this.userId)
      .select("*")
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return fail("Draft not found")
    await this.appendAudit(data.case_id, "draft_reviewed", { draftId, status })
    return ok(mapDraft(data))
  }

  /**
   * Records approval of the draft's *current* content hash. The FK to
   * (id, owner_id, content_hash) makes approval of another user's draft, or of a
   * hash the draft never had, impossible at the database level.
   */
  async recordApproval(draftId: string): Promise<RepoResult<CaseApproval>> {
    const draft = await this.client
      .from("correspondence_drafts")
      .select("*")
      .eq("id", draftId)
      .eq("owner_id", this.userId)
      .maybeSingle()
    if (draft.error) return fail(draft.error.message)
    if (!draft.data) return fail("Draft not found")

    const { data, error } = await this.client
      .from("approvals")
      .insert({
        user_id: this.userId,
        draft_id: draftId,
        approved_hash: draft.data.content_hash,
      })
      .select("*")
      .single()
    if (error) return fail(error.message)
    await this.appendAudit(draft.data.case_id, "draft_approved", { draftId })
    // Approval is a real lifecycle step, so the case moves to `approved` through
    // the real `approve` edge rather than being set there directly.
    await this.advanceTo(draft.data.case_id, "approved")
    return ok({
      id: data.id,
      caseId: draft.data.case_id,
      draftId: data.draft_id,
      approvedHash: data.approved_hash,
      approvedAt: data.approved_at,
    })
  }

  async listApprovals(caseId: string): Promise<RepoResult<CaseApproval[]>> {
    const drafts = await this.listDrafts(caseId)
    if (drafts.error) return fail(drafts.error)
    const draftIds = (drafts.data ?? []).map((draft) => draft.id)
    if (draftIds.length === 0) return ok([])

    const { data, error } = await this.client
      .from("approvals")
      .select("*")
      .eq("user_id", this.userId)
      .in("draft_id", draftIds)
    if (error) return fail(error.message)
    return ok(
      (data ?? []).map((row: ApprovalRow) => ({
        id: row.id,
        caseId,
        draftId: row.draft_id,
        approvedHash: row.approved_hash,
        approvedAt: row.approved_at,
      })),
    )
  }

  /**
   * Whether the draft's current content is still approved. A changed body
   * produces a different hash, so the stored approval stops matching and no
   * historic approval row is modified or deleted.
   */
  /**
   * The attachment rows recorded on one draft, owner-scoped.
   *
   * A narrow read rather than widening `CaseDraft`, because only the send engine
   * needs attachment provenance and widening the shared draft shape would ripple
   * into every existing consumer of the P5 model.
   */
  async getDraftAttachments(
    caseId: string,
    draftId: string,
  ): Promise<RepoResult<unknown>> {
    const { data, error } = await this.client
      .from("correspondence_drafts")
      .select("attachments")
      .eq("id", draftId)
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return fail("Draft not found")
    return ok(data.attachments)
  }

  async getApprovalState(draftId: string): Promise<RepoResult<{ approved: boolean }>> {
    const draft = await this.client
      .from("correspondence_drafts")
      .select("content_hash")
      .eq("id", draftId)
      .eq("owner_id", this.userId)
      .maybeSingle()
    if (draft.error) return fail(draft.error.message)
    if (!draft.data) return fail("Draft not found")
    const currentHash = draft.data.content_hash

    const { data, error } = await this.client
      .from("approvals")
      .select("approved_hash")
      .eq("draft_id", draftId)
      .eq("user_id", this.userId)
    if (error) return fail(error.message)

    const approved = (data ?? []).some((row) => isApprovalValid(row.approved_hash, currentHash))
    return ok({ approved })
  }
}
