import type { Database } from "@/lib/office/supabase/database"
import {
  type Case,
  type CaseAuditEvent,
  type CaseDraft,
  type CaseMessage,
  type CaseModule,
  type CaseSourceDocument,
  type CaseTask,
  type DocumentTranslation,
  type ExtractedFact,
} from "../contract"
import { resolveCaseStatus } from "../lifecycle"
import { resolveCaseModule } from "../module"

export type Db = Database["public"]

export type CaseRow = Db["Tables"]["cases"]["Row"]

export type DocumentRow = Db["Tables"]["source_documents"]["Row"]

export type DocumentTranslationRow = Db["Tables"]["document_translations"]["Row"]

export type FactRow = Db["Tables"]["extracted_facts"]["Row"]

export type MessageRow = Db["Tables"]["case_messages"]["Row"]

export type DraftRow = Db["Tables"]["correspondence_drafts"]["Row"]

export type ApprovalRow = Db["Tables"]["approvals"]["Row"]

export type TaskRow = Db["Tables"]["tasks"]["Row"]

export type AuditRow = Db["Tables"]["audit_events"]["Row"]

export type RepoResult<T> = { data: T | null; error: string | null; code?: string | null }

export const ok = <T>(data: T): RepoResult<T> => ({ data, error: null, code: null })

export const fail = <T>(error: string, code?: string | null): RepoResult<T> => ({ data: null, error, code: code ?? null })

/**
 * True when an error means an additive idempotency column is not present yet.
 * Both the Postgres code (`42703`, undefined_column) and the PostgREST schema-cache
 * code (`PGRST204`) are treated the same, so the application can preserve its
 * pre-migration write path while the relevant migration is pending.
 */
export function isMissingIdempotencyColumn(error: { code?: string | null } | null): boolean {
  return error?.code === "42703" || error?.code === "PGRST204"
}

export function columnMissing(error: { code?: string | null; message?: string } | null, column: string): boolean {
  if (!isMissingIdempotencyColumn(error)) return false
  return (error?.message ?? "").includes(column)
}

export function mapCase(row: CaseRow): Case {
  return {
    id: row.id,
    ownerId: row.owner_id,
    module: resolveCaseModule(row),
    status: resolveCaseStatus(row),
    title: row.title,
    intent: row.intent,
    uiLocale: row.ui_locale,
    conversationLocale: row.conversation_locale,
    institution: row.institution,
    deadline: row.deadline,
    createdAt: row.created_at,
    organizationId: row.organization_id ?? null,
    scopeModule: (row as { module?: string | null }).module,
  }
}

export function mapDocument(row: DocumentRow): CaseSourceDocument {
  return {
    id: row.id,
    caseId: row.case_id,
    path: row.path,
    mime: row.mime,
    sizeBytes: row.size_bytes,
    sha256: row.sha256,
    status: row.status,
    createdAt: row.created_at,
  }
}

export function mapDocumentTranslation(row: DocumentTranslationRow): DocumentTranslation {
  return {
    id: row.id,
    caseId: row.case_id,
    documentId: row.document_id,
    version: row.version,
    sourceLocale: row.source_locale,
    targetLocale: row.target_locale,
    sourceSha256: row.source_sha256,
    content: row.content,
    contentHash: row.content_hash,
    model: row.model,
    promptVersion: row.prompt_version,
    reviewStatus: row.review_status,
    createdAt: row.created_at,
  }
}

export function mapFact(row: FactRow): ExtractedFact {
  return {
    id: row.id,
    caseId: row.case_id,
    documentId: row.document_id,
    pageNo: row.page_no,
    key: row.key,
    value: row.value,
    evidence: row.evidence,
    sourceType: row.source_type,
    confidence: row.confidence,
    critical: row.critical,
    confirmedAt: row.confirmed_at,
    createdAt: row.created_at,
  }
}

export function mapMessage(row: MessageRow): CaseMessage {
  return {
    id: row.id,
    caseId: row.case_id,
    role: row.role,
    locale: row.locale,
    content: row.content,
    createdAt: row.created_at,
  }
}

export function mapDraft(row: DraftRow): CaseDraft {
  return {
    id: row.id,
    caseId: row.case_id,
    version: row.version,
    subject: row.subject_de,
    body: row.body_de,
    recipient: row.recipient,
    contentHash: row.content_hash,
    reviewStatus: row.review_status,
    model: row.model,
    createdAt: row.created_at,
  }
}

export function mapTask(row: TaskRow): CaseTask {
  return {
    id: row.id,
    caseId: row.case_id,
    type: row.type,
    dueAt: row.due_at,
    status: row.status,
    createdAt: row.created_at,
  }
}

export function mapAudit(row: AuditRow): CaseAuditEvent {
  return {
    id: row.id,
    caseId: row.case_id,
    action: row.action,
    metadata: row.metadata,
    createdAt: row.created_at,
  }
}

export type NewCaseInput = {
  title: string
  module: CaseModule
  intent: string
  uiLocale: string
  conversationLocale: string
  institution?: string | null
  deadline?: string | null
  /**
   * Shared with this organization in the same insert. The column is immutable
   * afterwards. When the organizations migration is not applied, the insert is
   * retried without the column and the case stays private.
   */
  organizationId?: string | null
  /**
   * When set, the case is bound to a service request id and the insert carries it
   * into the `service_request_id` column. The column has a partial UNIQUE index
   * per owner, so a concurrent duplicate insert fails with `23505` instead of
   * creating a second case. See `findCaseByServiceRequestId` for the recovery.
   */
  serviceRequestId?: string | null
}

export type NewFactInput = {
  key: string
  value: string
  critical?: boolean
  documentId?: string | null
  pageNo?: number | null
  evidence?: string | null
  confidence?: number | null
  /** Stable key used only for immutable, system-owned provisioning facts. */
  idempotencyKey?: string | null
}

export type NewDraftInput = {
  subject: string
  body: string
  recipient?: string | null
  model: string
  promptVersion: string
}

export type { DocumentPageText, DraftReviewStatus, HorizonCaseAction, HorizonCaseStatus, MissingInformation } from "../contract"
