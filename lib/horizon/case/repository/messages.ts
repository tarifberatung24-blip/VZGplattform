import type { CaseMessage } from "../contract"
import { computeContentHash } from "../approval"
import { normalizeTextIntake, textIntakeAuditMetadata, type TextIntakeKind } from "../../intake/text"
import { CaseFactsRepository } from "./facts"
import { fail, isMissingIdempotencyColumn, mapMessage, ok, type Db, type MessageRow, type RepoResult } from "./shared"

export class CaseMessagesRepository extends CaseFactsRepository {
  async addMessage(
    caseId: string,
    input: { role: "user" | "assistant"; locale: string; content: string; idempotencyKey?: string | null },
  ): Promise<RepoResult<CaseMessage>> {
    const trimmed = input.content.trim()
    if (trimmed.length < 1 || trimmed.length > 30000) return fail("Invalid message length")

    const values = {
      owner_id: this.userId,
      case_id: caseId,
      role: input.role,
      locale: input.locale as MessageRow["locale"],
      content: trimmed,
    }
    const messageInsert: Db["Tables"]["case_messages"]["Insert"] = input.idempotencyKey
      ? { ...values, idempotency_key: input.idempotencyKey }
      : values
    const { data, error } = await this.client
      .from("case_messages")
      .insert(messageInsert)
      .select("*")
      .single()

    if (error && input.idempotencyKey && isMissingIdempotencyColumn(error)) {
      const fallback = await this.client.from("case_messages").insert(values).select("*").single()
      if (fallback.error) return fail(fallback.error.message, fallback.error.code)
      return ok(mapMessage(fallback.data))
    }
    if (error && input.idempotencyKey && error.code === "23505") {
      const existing = await this.client
        .from("case_messages")
        .select("*")
        .eq("owner_id", this.userId)
        .eq("case_id", caseId)
        .eq("idempotency_key", input.idempotencyKey)
        .maybeSingle()
      if (existing.error || !existing.data) {
        return fail(existing.error?.message ?? "MESSAGE_IDEMPOTENCY_RECOVERY_FAILED", existing.error?.code)
      }
      return ok(mapMessage(existing.data))
    }
    if (error) return fail(error.message, error.code)
    return ok(mapMessage(data))
  }

  /**
   * P6 text intake: stores pasted text or email content verbatim.
   *
   * Persisted as a `user`-role message on the case spine rather than as a
   * `source_documents` row, because that table's `mime` CHECK admits only
   * PDF/JPEG/PNG and there is no file to store. The text is stored unchanged —
   * nothing is extracted from it here — and the append-only audit trail records
   * the input type, length and content hash.
   *
   * A `document`-sourced fact requires document_id, page_no and evidence (DB
   * CHECK), so text-derived facts are `user`-sourced and carry no page number.
   */
  async addTextIntake(
    caseId: string,
    input: { text: string; kind: TextIntakeKind; locale: string },
  ): Promise<RepoResult<CaseMessage>> {
    const owned = await this.getMine(caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")

    const normalized = normalizeTextIntake(input.text, input.kind)
    if (!normalized.ok) return fail(`Text intake rejected: ${normalized.reason}`)

    const message = await this.addMessage(caseId, {
      role: "user",
      locale: input.locale,
      content: normalized.value.text,
    })
    if (message.error || !message.data) return fail(message.error ?? "Text intake failed")

    const sha256 = await computeContentHash(normalized.value.text)
    const audited = await this.appendAudit(caseId, "text_intake_added", {
      ...textIntakeAuditMetadata({
        kind: normalized.value.kind,
        characterCount: normalized.value.characterCount,
        sha256,
      }),
      message_id: message.data.id,
    })
    if (audited.error) return fail(audited.error)

    await this.advanceTo(caseId, "collecting_data")
    return ok(message.data)
  }

  async listMessages(caseId: string): Promise<RepoResult<CaseMessage[]>> {
    const { data, error } = await this.client
      .from("case_messages")
      .select("*")
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .order("created_at", { ascending: true })
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapMessage))
  }
}
