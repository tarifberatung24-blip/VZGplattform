import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/office/supabase/database"
import { isWorkerLanguage } from "@/lib/welcome-desk/checklist"
import { authorizeWelcomeDeskCase, loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { mayPerformWelcomeDeskAction } from "@/lib/welcome-desk/access"

export const runtime = "nodejs"

type Candidate = Database["public"]["Tables"]["welcome_desk_hiring_candidates"]["Row"]
const STAGES: readonly Candidate["stage"][] = ["new", "screening", "offer", "hired", "onboarding"]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABLE_MISSING = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))
const isCandidateStage = (value: unknown): value is Candidate["stage"] =>
  typeof value === "string" && (STAGES as readonly string[]).includes(value)
const isHiringRole = (role: string) => mayPerformWelcomeDeskAction(role, "hiring")

async function loadHiringOrganizations(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const memberships = await loadWelcomeDeskMemberships(supabase, userId)
  if (memberships === null) return null
  return memberships.filter((membership) => isHiringRole(membership.role))
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const organizations = await loadHiringOrganizations(supabase, user.id)
  if (organizations === null) return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (organizations.length === 0) return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })

  const { data, error } = await supabase
    .from("welcome_desk_hiring_candidates")
    .select("id, owner_id, organization_id, name, role, site, language, contact, stage, onboarding_case_id, created_at, updated_at")
    .in("organization_id", organizations.map((organization) => organization.organizationId))
    .order("created_at", { ascending: false })
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "HIRING_NOT_CONFIGURED" : "HIRING_CANDIDATES_UNAVAILABLE" },
      { status: 503 },
    )
  }
  return NextResponse.json({ candidates: data ?? [] }, { status: 200, headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const name = typeof body?.name === "string" ? body.name.trim() : ""
  const role = typeof body?.role === "string" ? body.role.trim() : ""
  const site = typeof body?.site === "string" ? body.site.trim() : ""
  const contact = typeof body?.contact === "string" ? body.contact.trim() : ""
  const language = body?.language
  const requestedOrganizationId =
    typeof body?.organizationId === "string" && body.organizationId.length > 0
      ? body.organizationId
      : null
  if (
    !name || name.length > 200 ||
    !role || role.length > 200 ||
    !site || site.length > 200 ||
    !contact || contact.length > 320 ||
    !isWorkerLanguage(language) ||
    (requestedOrganizationId !== null && !UUID.test(requestedOrganizationId))
  ) {
    return NextResponse.json({ code: "HIRING_CANDIDATE_INVALID" }, { status: 400 })
  }

  const organizations = await loadHiringOrganizations(supabase, user.id)
  if (organizations === null) return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (organizations.length === 0) return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  const organization = requestedOrganizationId
    ? organizations.find((item) => item.organizationId === requestedOrganizationId)
    : organizations.length === 1 ? organizations[0] : null
  if (!organization) {
    return NextResponse.json(
      { code: requestedOrganizationId ? "WELCOME_DESK_ORG_FORBIDDEN" : "WELCOME_DESK_ORGANIZATION_REQUIRED" },
      { status: requestedOrganizationId ? 403 : 400 },
    )
  }

  const { data, error } = await supabase
    .from("welcome_desk_hiring_candidates")
    .insert({
      owner_id: user.id,
      organization_id: organization.organizationId,
      name,
      role,
      site,
      contact,
      language,
      stage: "new",
    })
    .select("id, owner_id, organization_id, name, role, site, language, contact, stage, onboarding_case_id, created_at, updated_at")
    .single()
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "HIRING_NOT_CONFIGURED" : "HIRING_CANDIDATE_CREATE_FAILED" },
      { status: 503 },
    )
  }
  return NextResponse.json({ candidate: data }, { status: 201 })
}

export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const body = await request.json().catch(() => null) as {
    candidateId?: unknown
    stage?: unknown
    caseId?: unknown
  } | null
  if (typeof body?.candidateId !== "string" || !UUID.test(body.candidateId) ||
      !isCandidateStage(body.stage)) {
    return NextResponse.json({ code: "HIRING_CANDIDATE_INVALID" }, { status: 400 })
  }

  const organizations = await loadHiringOrganizations(supabase, user.id)
  if (organizations === null) return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (organizations.length === 0) return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })

  const { data: candidate, error: candidateError } = await supabase
    .from("welcome_desk_hiring_candidates")
    .select("id, organization_id")
    .eq("id", body.candidateId)
    .in("organization_id", organizations.map((organization) => organization.organizationId))
    .maybeSingle()
  if (candidateError) {
    return NextResponse.json(
      { code: TABLE_MISSING(candidateError) ? "HIRING_NOT_CONFIGURED" : "HIRING_CANDIDATES_UNAVAILABLE" },
      { status: 503 },
    )
  }
  if (!candidate?.organization_id) return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  let onboardingCaseId: string | null = null
  if (body.stage === "onboarding") {
    if (typeof body.caseId !== "string" || !UUID.test(body.caseId)) {
      return NextResponse.json({ code: "HIRING_CANDIDATE_INVALID" }, { status: 400 })
    }
    const authorization = await authorizeWelcomeDeskCase(supabase, user.id, body.caseId, "hiring")
    if (authorization.kind === "unavailable") {
      return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
    }
    if (authorization.kind !== "allowed" ||
        authorization.caseRecord.organization_id !== candidate.organization_id) {
      return NextResponse.json({ code: "HIRING_ONBOARDING_CASE_NOT_FOUND" }, { status: 404 })
    }
    onboardingCaseId = body.caseId
  }

  const { data, error } = await supabase
    .from("welcome_desk_hiring_candidates")
    .update({
      stage: body.stage,
      ...(onboardingCaseId ? { onboarding_case_id: onboardingCaseId } : {}),
    })
    .eq("id", body.candidateId)
    .eq("organization_id", candidate.organization_id)
    .select("id, owner_id, organization_id, name, role, site, language, contact, stage, onboarding_case_id, created_at, updated_at")
    .maybeSingle()
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "HIRING_NOT_CONFIGURED" : "HIRING_CANDIDATE_UPDATE_FAILED" },
      { status: 503 },
    )
  }
  if (!data) return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })
  return NextResponse.json({ candidate: data }, { status: 200 })
}
