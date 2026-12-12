import { NextResponse } from "next/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { detectLanguage, parseTrainingInput } from "@/lib/welcome-desk/training"
import { createTraining, listTrainings } from "@/lib/welcome-desk/training-server"
import { trainingTranslationEnabled } from "@/lib/welcome-desk/training-translation"
import { requireTrainingStaff, trainingFailureResponse } from "@/lib/welcome-desk/training-route"

export const runtime = "nodejs"

/**
 * Training Center, staff side.
 * - GET  lists the trainings of every organization the user is staff in.
 * - POST creates a training: version 1 with the source text, the quiz and the
 *        source-language row (draft until an owner/admin approves it).
 * The language of the text is detected locally; nothing leaves the server here.
 */
export async function GET() {
  const staff = await requireTrainingStaff()
  if (!staff.ok) return staff.response
  const result = await listTrainings(staff.supabase, staff.organizationIds)
  if (!result.ok) return trainingFailureResponse(result.error)
  return NextResponse.json({
    trainings: result.trainings,
    canApprove: staff.adminOrganizationIds,
    aiTranslation: trainingTranslationEnabled(),
  }, { headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  const staff = await requireTrainingStaff()
  if (!staff.ok) return staff.response
  const rate = checkRateLimit(`welcome-desk-training-create:${staff.userId}`, { limit: 30, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
  const parsed = parseTrainingInput(await request.json().catch(() => null))
  if (!parsed.ok) return NextResponse.json({ code: parsed.error }, { status: 400 })
  if (!staff.organizationIds.includes(parsed.input.organizationId)) {
    return NextResponse.json({ code: "WELCOME_DESK_AGENCY_ACCESS_REQUIRED" }, { status: 403 })
  }
  const detection = detectLanguage(parsed.input.body)
  const created = await createTraining(staff.supabase, parsed.input, detection.language === "unknown" ? null : detection.language)
  if (!created.ok) return trainingFailureResponse(created.error)
  return NextResponse.json({ id: created.id, detectedLanguage: detection.language, confidence: detection.confidence }, { status: 201 })
}
