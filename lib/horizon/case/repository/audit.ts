import type { CaseAuditEvent } from "../contract"
import { RepositoryCore } from "./base"
import { fail, isMissingIdempotencyColumn, mapAudit, ok, type Db, type RepoResult } from "./shared"

export class AuditRepository extends RepositoryCore {
  async appendAudit(
    caseId: string | null,
    action: string,
    metadata: Record<string, unknown> = {},
    options?: { idempotencyKey?: string | null },
  ): Promise<RepoResult<CaseAuditEvent>> {
    const values = { actor_id: this.userId, case_id: caseId, action, metadata }
    const auditInsert: Db["Tables"]["audit_events"]["Insert"] = options?.idempotencyKey
      ? { ...values, idempotency_key: options.idempotencyKey }
      : values
    const { data, error } = await this.client
      .from("audit_events")
      .insert(auditInsert)
      .select("*")
      .single()

    if (error && options?.idempotencyKey && isMissingIdempotencyColumn(error)) {
      const fallback = await this.client.from("audit_events").insert(values).select("*").single()
      if (fallback.error) return fail(fallback.error.message, fallback.error.code)
      return ok(mapAudit(fallback.data))
    }
    if (error && options?.idempotencyKey && error.code === "23505") {
      let existingQuery = this.client
        .from("audit_events")
        .select("*")
        .eq("actor_id", this.userId)
        .eq("idempotency_key", options.idempotencyKey)
      existingQuery = caseId
        ? existingQuery.eq("case_id", caseId)
        : existingQuery.is("case_id", null)
      const existing = await existingQuery.maybeSingle()
      if (existing.error || !existing.data) {
        return fail(existing.error?.message ?? "AUDIT_IDEMPOTENCY_RECOVERY_FAILED", existing.error?.code)
      }
      return ok(mapAudit(existing.data))
    }
    if (error) return fail(error.message, error.code)
    return ok(mapAudit(data))
  }

  /** Audit reads are scoped to the acting user as well as the case. */
  async listAudit(caseId: string): Promise<RepoResult<CaseAuditEvent[]>> {
    const { data, error } = await this.client
      .from("audit_events")
      .select("*")
      .eq("case_id", caseId)
      .eq("actor_id", this.userId)
      .order("created_at", { ascending: false })
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapAudit))
  }
}
