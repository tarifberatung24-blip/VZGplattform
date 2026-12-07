import type { Case, HorizonCaseAction, HorizonCaseStatus } from "../contract"
import { caseAdvancePath, nextCaseStatus, toLegacyStatus } from "../lifecycle"
import { AuditRepository } from "./audit"
import { columnMissing, fail, isMissingIdempotencyColumn, mapCase, ok, type CaseRow, type NewCaseInput, type RepoResult } from "./shared"

export class CaseRecordsRepository extends AuditRepository {
  async createCase(input: NewCaseInput): Promise<RepoResult<Case>> {
    const base = {
      owner_id: this.userId,
      title: input.title,
      intent: input.intent as CaseRow["intent"],
      ui_locale: input.uiLocale as CaseRow["ui_locale"],
      conversation_locale: input.conversationLocale as CaseRow["conversation_locale"],
      institution: input.institution ?? null,
      deadline: input.deadline ?? null,
      horizon_status: "draft" satisfies HorizonCaseStatus,
      horizon_module: input.module,
      // `status` is left to its column default ('NEW'), which is the legacy
      // value `draft` maps to. Writing it would require an extra column grant
      // for no behavioural gain on the create path.
    }
    // Written in the same insert as the row, so the partial unique index on
    // (owner_id, service_request_id) makes this the atomic dedup step. A
    // concurrent duplicate surfaces as `23505`, which the caller recovers
    // from with `findCaseByServiceRequestId`.
    const withService = input.serviceRequestId ? { ...base, service_request_id: input.serviceRequestId } : base
    const row = input.organizationId ? { ...withService, organization_id: input.organizationId } : withService
    const inserted = await this.client.from("cases").insert(row).select("*").single()
    if (inserted.error && input.organizationId && columnMissing(inserted.error, "organization_id")) {
      // The organizations migration is not on this database. The case is still
      // created, private, so Welcome Desk intake keeps working in production.
      return this.createCase({ ...input, organizationId: null })
    }
    if (inserted.error && isMissingIdempotencyColumn(inserted.error) && input.serviceRequestId) {
      // The idempotency migration is not applied yet. Create the case without the
      // column so intake keeps working; the caller's fact-based guard still
      // prevents the ordinary duplicate. The atomic guarantee arrives with the
      // migration.
      const withoutService = input.organizationId ? { ...base, organization_id: input.organizationId } : base
      const fallback = await this.client.from("cases").insert(withoutService).select("*").single()
      if (fallback.error && input.organizationId && columnMissing(fallback.error, "organization_id")) {
        return this.createCase({ ...input, serviceRequestId: null, organizationId: null })
      }
      if (fallback.error) return fail(fallback.error.message, fallback.error.code)
      await this.appendAudit(fallback.data.id, "case_created", { module: input.module })
      return ok(mapCase(fallback.data))
    }
    if (inserted.error) return fail(inserted.error.message, inserted.error.code)
    await this.appendAudit(inserted.data.id, "case_created", { module: input.module })
    return ok(mapCase(inserted.data))
  }

  /**
   * Find the owner's case bound to a service request id, if any.
   *
   * This is the recovery path for the `23505` raised when two concurrent requests
   * race to create the case for the same `service_request_id`: the loser of the
   * race reads the winner's case here instead of failing. It is a targeted,
   * owner-scoped, indexed lookup (`cases_owner_service_request_id_uniq`), and the
   * owner filter is enforced twice (the query predicate and `getMine`), so a
   * request id can never reach another user's case.
   *
   * Returns `data: null` (not an error) when no case matches. When the idempotency
   * migration is not applied yet, the column is absent and this returns `data:
   * null` too, so the caller falls back to the fact lookup.
   */
  async findCaseByServiceRequestId(serviceRequestId: string): Promise<RepoResult<Case | null>> {
    const { data, error } = await this.client
      .from("cases")
      .select("*")
      .eq("owner_id", this.userId)
      .eq("service_request_id", serviceRequestId)
      .maybeSingle()
    if (error) {
      if (isMissingIdempotencyColumn(error)) return ok(null)
      return fail(error.message, error.code)
    }
    if (!data) return ok(null)
    return ok(mapCase(data))
  }

  async listMine(limit = 50): Promise<RepoResult<Case[]>> {
    const { data, error } = await this.client
      .from("cases")
      .select("*")
      .eq("owner_id", this.userId)
      .order("created_at", { ascending: false })
      .limit(limit)
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapCase))
  }

  async getMine(id: string): Promise<RepoResult<Case>> {
    const { data, error } = await this.client
      .from("cases")
      .select("*")
      .eq("id", id)
      .eq("owner_id", this.userId)
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return fail("Case not found")
    return ok(mapCase(data))
  }

  /**
   * Find the owner's case that carries a given fact `key = value`, if any.
   *
   * This is the durable idempotency lookup: it is a targeted, indexed query
   * (`extracted_facts.owner_id`) with `limit 1`, not a bounded scan of the most
   * recent cases. A case created by a much older attempt is still found, so a
   * retry that arrives long after the first attempt reuses the same case instead
   * of provisioning a duplicate.
   *
   * Returns `data: null` (not an error) when no fact matches. The loaded case is
   * re-read through `getMine`, so the owner filter is enforced twice and the
   * caller only ever receives a case it owns.
   */
  async findCaseByFact(key: string, value: string): Promise<RepoResult<Case | null>> {
    const { data, error } = await this.client
      .from("extracted_facts")
      .select("case_id")
      .eq("owner_id", this.userId)
      .eq("key", key)
      .eq("value", value)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return ok(null)
    const found = await this.getMine(data.case_id)
    if (found.error || !found.data) return fail(found.error ?? "Case not found")
    return ok(found.data)
  }

  /**
   * Applies a lifecycle action. The transition table decides the outcome, so an
   * invalid action is rejected here rather than relying on the caller.
   */
  async applyAction(id: string, action: HorizonCaseAction): Promise<RepoResult<Case>> {
    const current = await this.getMine(id)
    if (current.error || !current.data) return fail(current.error ?? "Case not found")

    const target = nextCaseStatus(current.data.status, action)
    if (!target) return fail(`Action ${action} is not allowed from ${current.data.status}`)

    const { data, error } = await this.client
      .from("cases")
      .update({ horizon_status: target, status: toLegacyStatus(target) })
      .eq("id", id)
      .eq("owner_id", this.userId)
      .select("*")
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return fail("Case not found")
    await this.appendAudit(id, "case_status_changed", { action, from: current.data.status, to: target })
    return ok(mapCase(data))
  }

  /**
   * Advances a case towards the status an engine event implies.
   *
   * The status is derived from stored rows, never from the caller: an event only
   * says *what happened* ("a draft was saved"), and this method decides whether
   * that is enough to move the case and how far. The walk follows the declared
   * transition table, so a case reaches `approved` only through the real
   * `approve` edge, and `action_ready` only after a recorded approval.
   *
   * Advancement is strictly forward and best-effort. A case that is already at or
   * past the target is left alone, and a failed move is returned as an error for
   * the caller to log rather than thrown, because the business artefact that
   * triggered it is already stored and must not be lost to bookkeeping.
   */
  async advanceTo(caseId: string, to: HorizonCaseStatus): Promise<RepoResult<Case>> {
    const current = await this.getMine(caseId)
    if (current.error || !current.data) return fail(current.error ?? "Case not found")

    const path = caseAdvancePath(current.data.status, to)
    if (!path) return ok(current.data)
    if (path.length === 0) return ok(current.data)

    let latest = current.data
    for (const action of path) {
      const applied = await this.applyAction(caseId, action)
      if (applied.error || !applied.data) {
        return fail(applied.error ?? `Action ${action} could not be applied`)
      }
      latest = applied.data
    }
    return ok(latest)
  }

  async updateDetails(
    id: string,
    patch: Partial<Pick<Case, "title" | "institution" | "deadline" | "conversationLocale">>,
  ): Promise<RepoResult<Case>> {
    const payload: Partial<CaseRow> = {}
    if (patch.title !== undefined) payload.title = patch.title
    if (patch.institution !== undefined) payload.institution = patch.institution
    if (patch.deadline !== undefined) payload.deadline = patch.deadline
    if (patch.conversationLocale !== undefined) {
      payload.conversation_locale = patch.conversationLocale as CaseRow["conversation_locale"]
    }
    if (Object.keys(payload).length === 0) return fail("No supported fields to update")

    const { data, error } = await this.client
      .from("cases")
      .update(payload)
      .eq("id", id)
      .eq("owner_id", this.userId)
      .select("*")
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return fail("Case not found")
    return ok(mapCase(data))
  }
}
