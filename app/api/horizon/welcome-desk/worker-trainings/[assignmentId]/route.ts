import { NextResponse } from "next/server"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { openInvite } from "@/lib/welcome-desk/invite-upload"
import { hashInviteToken } from "@/lib/welcome-desk/pilot"
import { isUuid } from "@/lib/welcome-desk/training"
import { submitWorkerTraining } from "@/lib/welcome-desk/training-server"

export const runtime = "nodejs"

const INVITE_TOKEN_HEADER = "x-welcome-desk-invite"

/**
 * The worker submits the quiz of one assigned training. The invite token (in a
 * header, never the URL) stands in for a session and pins every query to its
 * case. The server scores the answers; the client never sees the answer key.
 */
export async function POST(request: Request, { params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = await params
  if (!isUuid(assignmentId)) return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 })
  const token = request.headers.get(INVITE_TOKEN_HEADER) ?? ""
  const invite = await openInvite(token)
  if (!invite) return NextResponse.json({ code: "WELCOME_DESK_INVITE_INVALID" }, { status: 404 })
  const rate = await checkRateLimitDurable(`welcome-desk-training-submit:${hashInviteToken(token)}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
  const body = (await request.json().catch(() => null)) as { answers?: unknown; confirmedRead?: unknown } | null
  const result = await submitWorkerTraining(invite.caseId, invite.ownerId, assignmentId, { answers: body?.answers, confirmedRead: body?.confirmedRead })
  if (result.ok) return NextResponse.json(result, { status: 200, headers: { "Cache-Control": "no-store" } })
  const status = result.error === "NOT_FOUND" ? 404
    : result.error === "UNAVAILABLE" ? 503
      : result.error === "ALREADY_PASSED" || result.error === "TOO_MANY_ATTEMPTS" ? 409
        : 400
  return NextResponse.json({ code: result.error }, { status })
}
