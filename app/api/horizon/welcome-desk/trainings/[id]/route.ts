import { NextResponse } from "next/server"
import { checkRateLimit } from "@/lib/rate-limit"
import {
  cleanBody,
  cleanTitle,
  detectLanguage,
  isTrainingLanguage,
  isUuid,
  isValidDateOnly,
  parseSourceQuiz,
  TRAINING_LIMITS,
} from "@/lib/welcome-desk/training"
import {
  approveTranslation,
  assignTraining,
  createNewVersion,
  getTrainingDetail,
  saveTranslation,
  setTrainingStatus,
} from "@/lib/welcome-desk/training-server"
import { draftTrainingTranslation } from "@/lib/welcome-desk/training-translation"
import { requireTrainingStaff, trainingFailureResponse } from "@/lib/welcome-desk/training-route"

export const runtime = "nodejs"
// An AI draft of a long instruction is several provider calls.
export const maxDuration = 120

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ code: "TRAINING_NOT_FOUND" }, { status: 404 })
  const staff = await requireTrainingStaff()
  if (!staff.ok) return staff.response
  const result = await getTrainingDetail(staff.supabase, id)
  if (!result.ok) return trainingFailureResponse(result.error)
  return NextResponse.json({
    ...result.detail,
    canApprove: staff.adminOrganizationIds.includes(result.detail.training.organizationId),
  }, { headers: { "Cache-Control": "no-store" } })
}

/**
 * One POST with an `action`:
 *   save_translation   { language, title, body, quiz }  manual text, back to draft
 *   draft_translation  { language }                     AI draft, stored as draft
 *   approve            { language }                     owner/admin only (DB-enforced)
 *   publish | archive
 *   assign             { caseIds[], dueDate? }
 *   new_version        { title, body, quiz, sourceLanguage? }
 */
export async function POST(request: Request, { params }: Params) {
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ code: "TRAINING_NOT_FOUND" }, { status: 404 })
  const staff = await requireTrainingStaff()
  if (!staff.ok) return staff.response
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const action = body?.action
  if (!body || typeof action !== "string") return NextResponse.json({ code: "ACTION_INVALID" }, { status: 400 })

  if (action === "save_translation") {
    if (!isTrainingLanguage(body.language)) return NextResponse.json({ code: "LANGUAGE_INVALID" }, { status: 400 })
    const title = cleanTitle(body.title)
    const text = cleanBody(body.body, TRAINING_LIMITS.translatedBodyMax)
    if (!title || !text) return NextResponse.json({ code: "TRANSLATION_INVALID" }, { status: 400 })
    const origin = body.origin === "ai_draft" ? "ai_draft" : "manual"
    const result = await saveTranslation(staff.supabase, id, { language: body.language, title, body: text, quiz: body.quiz, origin })
    return result.ok ? NextResponse.json({ ok: true }) : trainingFailureResponse(result.error)
  }

  if (action === "draft_translation") {
    if (!isTrainingLanguage(body.language)) return NextResponse.json({ code: "LANGUAGE_INVALID" }, { status: 400 })
    const rate = checkRateLimit(`welcome-desk-training-ai:${staff.userId}`, { limit: 20, windowMs: 60 * 60_000 })
    if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
    const detail = await getTrainingDetail(staff.supabase, id)
    if (!detail.ok) return trainingFailureResponse(detail.error)
    const { version } = detail.detail
    const drafted = await draftTrainingTranslation({ source: version.sourceLanguage, target: body.language, title: version.title, body: version.body, quiz: version.quiz })
    if (!drafted.ok) return NextResponse.json({ code: drafted.error }, { status: drafted.error === "TRANSLATION_DISABLED" ? 409 : 502 })
    const saved = await saveTranslation(staff.supabase, id, { language: body.language, ...drafted.draft, origin: "ai_draft" })
    return saved.ok ? NextResponse.json({ ok: true }) : trainingFailureResponse(saved.error)
  }

  if (action === "approve") {
    if (!isTrainingLanguage(body.language)) return NextResponse.json({ code: "LANGUAGE_INVALID" }, { status: 400 })
    const result = await approveTranslation(staff.supabase, id, body.language)
    return result.ok ? NextResponse.json({ ok: true }) : trainingFailureResponse(result.error)
  }

  if (action === "publish" || action === "archive") {
    const result = await setTrainingStatus(staff.supabase, id, action === "publish" ? "published" : "archived")
    return result.ok ? NextResponse.json({ ok: true }) : trainingFailureResponse(result.error)
  }

  if (action === "assign") {
    const caseIds = Array.isArray(body.caseIds) ? [...new Set(body.caseIds.filter(isUuid))] : []
    if (caseIds.length === 0 || caseIds.length > 200) return NextResponse.json({ code: "CASES_INVALID" }, { status: 400 })
    const dueDate = body.dueDate === null || body.dueDate === undefined || body.dueDate === "" ? null : body.dueDate
    if (dueDate !== null && !isValidDateOnly(dueDate)) return NextResponse.json({ code: "DUE_DATE_INVALID" }, { status: 400 })
    const result = await assignTraining(staff.supabase, id, caseIds, dueDate)
    return result.ok ? NextResponse.json({ outcomes: result.outcomes }) : trainingFailureResponse(result.error)
  }

  if (action === "new_version") {
    const title = cleanTitle(body.title)
    const text = cleanBody(body.body)
    if (!title || !text) return NextResponse.json({ code: "BODY_INVALID" }, { status: 400 })
    // The topic's minimum (none for company rules) is checked in createNewVersion.
    const quiz = parseSourceQuiz(body.quiz ?? [], 0)
    if (!quiz.ok) return NextResponse.json({ code: quiz.error }, { status: 400 })
    const sourceLanguage = body.sourceLanguage ?? "de"
    if (!isTrainingLanguage(sourceLanguage)) return NextResponse.json({ code: "LANGUAGE_INVALID" }, { status: 400 })
    const detection = detectLanguage(text)
    const result = await createNewVersion(staff.supabase, id, { title, body: text, quiz: quiz.quiz, sourceLanguage }, detection.language === "unknown" ? null : detection.language)
    return result.ok ? NextResponse.json({ version: result.version, detectedLanguage: detection.language }) : trainingFailureResponse(result.error)
  }

  return NextResponse.json({ code: "ACTION_INVALID" }, { status: 400 })
}
