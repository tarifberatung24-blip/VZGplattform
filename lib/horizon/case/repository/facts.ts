import type { ExtractedFact } from "../contract"
import { CaseDocumentsRepository } from "./documents"
import { fail, isMissingIdempotencyColumn, mapFact, ok, type FactRow, type NewFactInput, type RepoResult } from "./shared"

export class CaseFactsRepository extends CaseDocumentsRepository {
  async addFacts(
    caseId: string,
    facts: readonly NewFactInput[],
    options: { auditIdempotencyKey?: string } = {},
  ): Promise<RepoResult<ExtractedFact[]>> {
    if (facts.length === 0) return ok([])
    const owned = await this.getMine(caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")

    const toRow = (fact: NewFactInput) => ({
      owner_id: this.userId,
      case_id: caseId,
      document_id: fact.documentId ?? null,
      page_no: fact.pageNo ?? null,
      key: fact.key,
      value: fact.value,
      evidence: fact.evidence ?? null,
      confidence: fact.confidence ?? null,
      critical: fact.critical ?? false,
      source_type: (fact.documentId ? "document" : "user") as FactRow["source_type"],
    })

    let rows: FactRow[] = []
    if (!facts.some((fact) => fact.idempotencyKey)) {
      const { data, error } = await this.client
        .from("extracted_facts")
        .insert(facts.map(toRow))
        .select("*")
      if (error) return fail(error.message, error.code)
      rows = data ?? []
    } else {
      // Provisioning-owned facts are inserted individually. The unique
      // (owner_id, idempotency_key) index makes each insert atomic, while
      // existing user-edited facts remain untouched because callers only pass
      // facts that were absent at the start of this repair.
      let migrationMissing = false
      for (const fact of facts) {
        const idempotencyKey = fact.idempotencyKey ?? null
        const { data, error } = await this.client
          .from("extracted_facts")
          .insert({ ...toRow(fact), idempotency_key: idempotencyKey })
          .select("*")
          .single()

        if (error && idempotencyKey && isMissingIdempotencyColumn(error)) {
          // The additive migration is not live yet. Preserve compatibility by
          // falling back to the pre-migration insert path.
          migrationMissing = true
          break
        }
        if (error && idempotencyKey && error.code === "23505") {
          const existing = await this.client
            .from("extracted_facts")
            .select("*")
            .eq("owner_id", this.userId)
            .eq("case_id", caseId)
            .eq("idempotency_key", idempotencyKey)
            .maybeSingle()
          if (existing.error || !existing.data) {
            return fail(existing.error?.message ?? "FACT_IDEMPOTENCY_RECOVERY_FAILED", existing.error?.code)
          }
          rows.push(existing.data)
          continue
        }
        if (error) return fail(error.message, error.code)
        rows.push(data)
      }

      if (migrationMissing) {
        const fallback = await this.client
          .from("extracted_facts")
          .insert(facts.map(toRow))
          .select("*")
        if (fallback.error) return fail(fallback.error.message, fallback.error.code)
        rows = fallback.data ?? []
      }
    }

    // Audit failure is a real write failure. A retry will find the facts already
    // present and repair this event independently, rather than losing the audit.
    const audited = await this.appendAudit(
      caseId,
      "facts_added",
      { count: facts.length },
      options.auditIdempotencyKey ? { idempotencyKey: options.auditIdempotencyKey } : undefined,
    )
    if (audited.error) return fail(audited.error, audited.code)
    return ok(rows.map(mapFact))
  }

  async listFacts(caseId: string): Promise<RepoResult<ExtractedFact[]>> {
    const { data, error } = await this.client
      .from("extracted_facts")
      .select("*")
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .order("created_at", { ascending: true })
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapFact))
  }

  async confirmFact(factId: string): Promise<RepoResult<ExtractedFact>> {
    const { data, error } = await this.client
      .from("extracted_facts")
      .update({ confirmed_at: new Date().toISOString() })
      .eq("id", factId)
      .eq("owner_id", this.userId)
      .select("*")
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return fail("Fact not found")
    await this.appendAudit(data.case_id, "fact_confirmed", { factId })
    return ok(mapFact(data))
  }
}
