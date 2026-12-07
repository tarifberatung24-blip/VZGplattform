import type { CaseSourceDocument, DocumentPageText, DocumentTranslation } from "../contract"
import { CaseRecordsRepository } from "./cases"
import { fail, mapDocument, mapDocumentTranslation, ok, type RepoResult } from "./shared"

export class CaseDocumentsRepository extends CaseRecordsRepository {
  async attachSourceDocument(input: {
    caseId: string
    path: string
    mime: "application/pdf" | "image/jpeg" | "image/png"
    sizeBytes: number
    sha256: string
  }): Promise<RepoResult<CaseSourceDocument>> {
    const owned = await this.getMine(input.caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")

    const { data, error } = await this.client
      .from("source_documents")
      .insert({
        owner_id: this.userId,
        case_id: input.caseId,
        path: input.path,
        mime: input.mime,
        size_bytes: input.sizeBytes,
        sha256: input.sha256,
      })
      .select("*")
      .single()
    if (error) return fail(error.message, error.code)
    await this.appendAudit(input.caseId, "document_attached", { documentId: data.id })
    // A document is intake: the case is no longer an empty draft. Best-effort,
    // because the document is stored either way and the status is derived.
    await this.advanceTo(input.caseId, "collecting_data")
    return ok(mapDocument(data))
  }

  async listDocuments(caseId: string): Promise<RepoResult<CaseSourceDocument[]>> {
    const { data, error } = await this.client
      .from("source_documents")
      .select("*")
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .order("created_at", { ascending: false })
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapDocument))
  }

  async listDocumentTranslations(
    caseId: string,
    documentId: string,
  ): Promise<RepoResult<DocumentTranslation[]>> {
    const { data, error } = await this.client
      .from("document_translations")
      .select("*")
      .eq("case_id", caseId)
      .eq("document_id", documentId)
      .eq("owner_id", this.userId)
      .order("version", { ascending: false })
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapDocumentTranslation))
  }

  /**
   * The extracted text of a case's documents, page-ordered, for P16.
   *
   * Read through the session client with the `owner_id` filter, so the existing
   * `document_pages_read_own` policy and this filter both apply. Returns the text
   * only — the caller classifies and quotes it, and a document whose pages were
   * never extracted simply contributes nothing rather than being guessed at.
   */
  async listDocumentPages(caseId: string): Promise<RepoResult<DocumentPageText[]>> {
    const { data, error } = await this.client
      .from("document_pages")
      .select("document_id, page_no, text_content, confidence")
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .order("page_no", { ascending: true })
    if (error) return fail(error.message)
    return ok(
      (data ?? []).map((row) => ({
        documentId: row.document_id,
        pageNo: row.page_no,
        text: row.text_content,
        confidence: row.confidence,
      })),
    )
  }
}
