import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/office/supabase/database"
import { isWelcomeDeskTitle } from "@/lib/welcome-desk/pilot"
import { isWorkerLanguage } from "@/lib/welcome-desk/checklist"

export const runtime = "nodejs"

type Candidate = Database["public"]["Tables"]["welcome_desk_hiring_candidates"]["Row"]
const STAGES: readonly Candidate["stage"][] = ["new", "screening", "offer", "hired", "onboarding"]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABLE_MISSING = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))
const isCandidateStage = (value: unknown): value is Candidate["stage"] =>
  typeof value === "string" && (STAGES as readonly string[]).includes(value)

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const { data, error } = await supabase
    .from("welcome_desk_hiring_candidates")
    .select("id, owner_id, name, role, site, language, contact, stage, onboarding_case_id, created_at, updated_at")
    .eq("owner_id", user.id)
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
  if (
    !name || name.length > 200 ||
    !role || role.length > 200 ||
    !site || site.length > 200 ||
    !contact || contact.length > 320 ||
    !isWorkerLanguage(language)
  ) {
    return NextResponse.json({ code: "HIRING_CANDIDATE_INVALID" }, { status: 400 })
  }

  const { data, error } = await supabase
    .from("welcome_desk_hiring_candidates")
    .insert({ owner_id: user.id, name, role, site, contact, language, stage: "new" })
    .select("id, owner_id, name, role, site, language, contact, stage, onboarding_case_id, created_at, updated_at")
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

  let onboardingCaseId: string | null = null
  if (body.stage === "onboarding") {
    if (typeof body.caseId !== "string" || !UUID.test(body.caseId)) {
      return NextResponse.json({ code: "HIRING_CANDIDATE_INVALID" }, { status: 400 })
    }
    const ownedCase = await supabase
      .from("cases")
      .select("id, title")
      .eq("id", body.caseId)
      .eq("owner_id", user.id)
      .maybeSingle()
    if (ownedCase.error || !ownedCase.data || !isWelcomeDeskTitle(ownedCase.data.title)) {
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
    .eq("owner_id", user.id)
    .select("id, owner_id, name, role, site, language, contact, stage, onboarding_case_id, created_at, updated_at")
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
