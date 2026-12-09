import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { issueCaseInvite, revokeCaseInvite } from "@/lib/welcome-desk/invite"
import { authorizeWelcomeDeskCase } from "@/lib/welcome-desk/server-access"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Replaces the worker link for one case the caller owns.
 * The previous token stops working because only the new hash is kept.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const rate = checkRateLimit(`welcome-desk-invite:${user.id}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })

  const body = (await request.json().catch(() => null)) as { caseId?: unknown } | null
  if (!body || typeof body.caseId !== "string" || !UUID.test(body.caseId)) {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  }

  const authorization = await authorizeWelcomeDeskCase(supabase, user.id, body.caseId)
  if (authorization.kind === "unavailable") {
    return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  }
  if (authorization.kind !== "allowed") {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 404 })
  }

  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "WELCOME_DESK_INVITE_UNAVAILABLE" }, { status: 503 })
  const invite = await issueCaseInvite(admin, {
    ownerId: authorization.caseRecord.owner_id,
    caseId: body.caseId,
  })
  if (!invite) return NextResponse.json({ code: "WELCOME_DESK_INVITE_FAILED" }, { status: 503 })
  return NextResponse.json(
    { invitePath: invite.invitePath, expiresAt: invite.expiresAt },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  )
}

/**
 * Revokes the worker link for one case the caller owns (audit L3), e.g. when the
 * worker left or the link was shared by mistake. A new link can be issued later.
 */
export async function DELETE(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const rate = checkRateLimit(`welcome-desk-invite:${user.id}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })

  const body = (await request.json().catch(() => null)) as { caseId?: unknown } | null
  if (!body || typeof body.caseId !== "string" || !UUID.test(body.caseId)) {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  }

  const authorization = await authorizeWelcomeDeskCase(supabase, user.id, body.caseId)
  if (authorization.kind === "unavailable") {
    return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  }
  if (authorization.kind !== "allowed") {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 404 })
  }

  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "WELCOME_DESK_INVITE_UNAVAILABLE" }, { status: 503 })
  if (!(await revokeCaseInvite(admin, { caseId: body.caseId }))) {
    return NextResponse.json({ code: "WELCOME_DESK_INVITE_FAILED" }, { status: 503 })
  }
  return NextResponse.json({ revoked: true }, { status: 200, headers: { "Cache-Control": "no-store" } })
}
