import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { WELCOME_DESK_INVITE_FACT, createInviteToken, isWelcomeDeskTitle } from "@/lib/welcome-desk/pilot"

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

  const owned = await supabase
    .from("cases")
    .select("id, title")
    .eq("id", body.caseId)
    .eq("owner_id", user.id)
    .maybeSingle()
  if (owned.error || !owned.data || !isWelcomeDeskTitle(owned.data.title)) {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 404 })
  }

  const invite = createInviteToken()
  const updated = await supabase
    .from("extracted_facts")
    .update({ value: invite.hash })
    .eq("owner_id", user.id)
    .eq("case_id", body.caseId)
    .eq("key", WELCOME_DESK_INVITE_FACT)
    .select("id")
  if (updated.error) return NextResponse.json({ code: "WELCOME_DESK_INVITE_FAILED" }, { status: 503 })
  if (!updated.data || updated.data.length === 0) {
    const inserted = await supabase.from("extracted_facts").insert({
      owner_id: user.id,
      case_id: body.caseId,
      key: WELCOME_DESK_INVITE_FACT,
      value: invite.hash,
      source_type: "user",
      critical: false,
    })
    if (inserted.error) return NextResponse.json({ code: "WELCOME_DESK_INVITE_FAILED" }, { status: 503 })
  }
  return NextResponse.json({ invitePath: `/welcome-desk/join/${invite.token}` }, { status: 200 })
}
