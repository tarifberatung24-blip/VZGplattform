import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { createCaseEngine } from "@/lib/horizon/case"
import { isWorkerLanguage, persistableChecklistState } from "@/lib/welcome-desk/checklist"
import { buildEmployerCase } from "@/lib/welcome-desk/employer-case"
import { caseInviteExists, issueCaseInvite } from "@/lib/welcome-desk/invite"
import { authorizeWelcomeDeskCase, loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { mayPerformWelcomeDeskAction } from "@/lib/welcome-desk/access"
import { WELCOME_DESK_CANDIDATE_FACT } from "@/lib/welcome-desk/pilot"
import { hasRequiredRegulatedPaperForms, isRegulatedCandidateSector } from "@/lib/welcome-desk/candidate-documents"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABLE_MISSING = (error: { code?: string | null; message?: string | null } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))

const CANDIDATE_FIELDS = "id, owner_id, organization_id, name, role, site, language, contact, stage, onboarding_case_id"

function onboardingRequestId(candidateId: string): string {
  return `welcome-desk-onboarding:${candidateId}`
}

/**
 * The single server-side Candidate → Onboarding transition.
 *
 * Everything runs from `candidateId`: the route creates (or recovers) exactly one
 * canonical Welcome Desk case, its checklist and its invite, then links the
 * candidate. Retrying is safe:
 *
 * - `already_onboarded` — the candidate already points at a valid same-org case.
 * - `recovered`         — a previous attempt created the case but did not finish;
 *                          the existing case is reused, not duplicated.
 * - `created`           — this call created the case.
 *
 * The atomic dedup key is the case `service_request_id` (unique per owner); a
 * fact on the case is the durable fallback when that column is not applied yet.
 * The browser holds no state the recovery depends on.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`welcome-desk-onboarding:${user.id}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const body = (await request.json().catch(() => null)) as { candidateId?: unknown } | null
  if (typeof body?.candidateId !== "string" || !UUID.test(body.candidateId)) {
    return NextResponse.json({ code: "HIRING_CANDIDATE_INVALID" }, { status: 400 })
  }
  const candidateId = body.candidateId

  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  const hiringOrganizationIds = memberships
    .filter((membership) => mayPerformWelcomeDeskAction(membership.role, "hiring"))
    .map((membership) => membership.organizationId)
  if (hiringOrganizationIds.length === 0) {
    return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  }

  const { data: candidate, error: candidateError } = await supabase
    .from("welcome_desk_hiring_candidates")
    .select(CANDIDATE_FIELDS)
    .eq("id", candidateId)
    .in("organization_id", hiringOrganizationIds)
    .maybeSingle()
  if (candidateError) {
    return NextResponse.json(
      { code: TABLE_MISSING(candidateError) ? "HIRING_NOT_CONFIGURED" : "HIRING_CANDIDATES_UNAVAILABLE" },
      { status: 503 },
    )
  }
  if (!candidate?.organization_id) return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })
  if (!isWorkerLanguage(candidate.language)) return NextResponse.json({ code: "HIRING_CANDIDATE_INVALID" }, { status: 400 })

  // German statutory sectors: paper-signed contract (§2(1) NachwG) and pre-work
  // written ID-carrying notice (§2a(1)-(2) SchwarzArbG) must be human-verified
  // before onboarding completion/transition. No automated decision.
  if (isRegulatedCandidateSector(candidate.role, candidate.site)) {
    const docs = await supabase
      .from("welcome_desk_candidate_documents")
      .select("document_kind, processing_status, paper_signed, human_verified_by, human_verified_at, source_provenance")
      .eq("candidate_id", candidateId)
      .eq("organization_id", candidate.organization_id)
    if (docs.error) {
      return NextResponse.json(
        { code: TABLE_MISSING(docs.error) ? "CANDIDATE_DOCUMENTS_NOT_CONFIGURED" : "CANDIDATE_DOCUMENTS_UNAVAILABLE" },
        { status: 503 },
      )
    }
    const paper = hasRequiredRegulatedPaperForms((docs.data ?? []) as Array<{
      document_kind: "cv" | "identity" | "qualification" | "employment_evidence" | "paper_signature" | "other"
      processing_status: "pending_upload" | "uploaded" | "ready" | "failed"
      paper_signed: boolean
      human_verified_by: string | null
      human_verified_at: string | null
      source_provenance: string
    }>)
    if (!paper.ok) {
      return NextResponse.json(
        { code: "REGULATED_SECTOR_PAPER_FORMS_REQUIRED", missing: paper.missing },
        { status: 409 },
      )
    }
  }

  if (candidate.onboarding_case_id) {
    const linked = await authorizeWelcomeDeskCase(supabase, user.id, candidate.onboarding_case_id, "hiring")
    if (linked.kind === "unavailable") {
      return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
    }
    if (linked.kind !== "allowed" || linked.caseRecord.organization_id !== candidate.organization_id) {
      return NextResponse.json({ code: "HIRING_ONBOARDING_LINK_INVALID" }, { status: 409 })
    }
    return NextResponse.json(
      { outcome: "already_onboarded", caseId: candidate.onboarding_case_id, candidate, invitePath: null },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    )
  }

  const engine = await createCaseEngine()
  if (!engine.configured) return NextResponse.json({ code: "WELCOME_DESK_NOT_CONFIGURED" }, { status: 503 })
  if (!engine.repository || !engine.userId) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const serviceRequestId = onboardingRequestId(candidateId)
  let caseId: string | null = null
  let outcome: "created" | "recovered" = "created"

  const byRequest = await engine.repository.findCaseByServiceRequestId(serviceRequestId)
  if (byRequest.error) return NextResponse.json({ code: "WELCOME_DESK_CASE_FAILED" }, { status: 503 })
  if (byRequest.data) {
    caseId = byRequest.data.id
    outcome = "recovered"
  } else {
    const byFact = await engine.repository.findCaseByFact(WELCOME_DESK_CANDIDATE_FACT, candidateId)
    if (byFact.error) return NextResponse.json({ code: "WELCOME_DESK_CASE_FAILED" }, { status: 503 })
    if (byFact.data) {
      caseId = byFact.data.id
      outcome = "recovered"
    }
  }

  const { caseInput, checklist } = buildEmployerCase({
    name: candidate.name,
    language: candidate.language,
    employerName: candidate.site,
  })

  if (!caseId) {
    const created = await engine.repository.createCase({
      ...caseInput,
      organizationId: candidate.organization_id,
      serviceRequestId,
    })
    if (created.error || !created.data) {
      const raced = await engine.repository.findCaseByServiceRequestId(serviceRequestId)
      if (raced.data) {
        caseId = raced.data.id
        outcome = "recovered"
      } else {
        return NextResponse.json({ code: "WELCOME_DESK_CASE_FAILED" }, { status: 503 })
      }
    } else {
      caseId = created.data.id
      // A durable fact keyed by candidate id is the recovery path when the case
      // idempotency column is not on the database yet. Authenticated users only
      // hold a narrow insert grant here, so use the service role.
      await (createAdminClient() ?? supabase).from("extracted_facts").insert({
        owner_id: engine.userId,
        case_id: caseId,
        key: WELCOME_DESK_CANDIDATE_FACT,
        value: candidateId,
        source_type: "user",
        critical: false,
      })
    }
  }

  // Repair path: a previous attempt may have created the case but failed before
  // the checklist or invite. Upserting is idempotent (`ignoreDuplicates`) so an
  // existing checklist keeps its progress.
  const rows = persistableChecklistState(checklist).map((item) => ({
    owner_id: engine.userId,
    case_id: caseId,
    step_key: item.key,
    status: item.status,
    worker_language: candidate.language,
    updated_by: engine.userId,
  }))
  const written = await supabase
    .from("welcome_desk_checklist_items")
    .upsert(rows, { onConflict: "case_id,step_key", ignoreDuplicates: true })
  if (written.error && !TABLE_MISSING(written.error)) {
    return NextResponse.json({ code: "WELCOME_DESK_CHECKLIST_FAILED", caseId }, { status: 503 })
  }

  // Atomic/idempotent link: only the first request links the candidate.
  const linked = await supabase
    .from("welcome_desk_hiring_candidates")
    .update({ stage: "onboarding", onboarding_case_id: caseId })
    .eq("id", candidateId)
    .eq("organization_id", candidate.organization_id)
    .is("onboarding_case_id", null)
    .select(CANDIDATE_FIELDS)
    .maybeSingle()
  if (linked.error) {
    return NextResponse.json(
      { code: TABLE_MISSING(linked.error) ? "HIRING_NOT_CONFIGURED" : "HIRING_ONBOARDING_LINK_FAILED", caseId },
      { status: 503 },
    )
  }
  if (!linked.data) {
    // Another concurrent request linked the candidate first. Return that case.
    const { data: raced } = await supabase
      .from("welcome_desk_hiring_candidates")
      .select(CANDIDATE_FIELDS)
      .eq("id", candidateId)
      .in("organization_id", hiringOrganizationIds)
      .maybeSingle()
    if (raced?.onboarding_case_id) {
      return NextResponse.json(
        { outcome: "already_onboarded", caseId: raced.onboarding_case_id, candidate: raced, invitePath: null },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      )
    }
    return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })
  }

  // Issue/rotate an invite only after this request wins the candidate link CAS.
  // Concurrent losers returned above, so they cannot invalidate the winner's URL.
  let invitePath: string | null = null
  const hasInvite = await caseInviteExists(supabase, { ownerId: engine.userId, caseId })
  if (!hasInvite) {
    // Service role also supports the legacy fact bridge before the invite migration exists.
    const invite = await issueCaseInvite(createAdminClient() ?? supabase, { ownerId: engine.userId, caseId })
    invitePath = invite?.invitePath ?? null
    if (!invite) {
      // Candidate is already linked; a separate invite action can safely recover this case.
      return NextResponse.json({ code: "WELCOME_DESK_INVITE_FAILED", caseId }, { status: 503 })
    }
  }

  return NextResponse.json(
    { outcome, caseId, candidate: linked.data, invitePath },
    { status: outcome === "created" ? 201 : 200, headers: { "Cache-Control": "no-store" } },
  )
}
