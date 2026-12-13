import { NextResponse } from "next/server"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { createClient } from "@/lib/supabase/server"
import { BROADCAST_MAX_CASES, BROADCAST_MAX_TEXT, broadcastMessage } from "@/lib/welcome-desk/broadcast-server"

export const runtime = "nodejs"
export const maxDuration = 60

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Staff: send one message to several workers (each gets it in their own chat and language). */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { caseIds?: unknown; text?: unknown } | null
  const caseIds = Array.isArray(body?.caseIds) ? [...new Set(body.caseIds.filter((id): id is string => typeof id === "string" && UUID.test(id)))] : []
  const text = typeof body?.text === "string" ? body.text.trim() : ""
  if (caseIds.length === 0 || caseIds.length > BROADCAST_MAX_CASES || text.length === 0 || text.length > BROADCAST_MAX_TEXT) {
    return NextResponse.json({ code: "BROADCAST_INVALID" }, { status: 400 })
  }
  const rate = await checkRateLimitDurable(`welcome-desk-broadcast:${user.id}`, { limit: 10, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
  const result = await broadcastMessage(supabase, user.id, { caseIds, text })
  if (!result.ok) return NextResponse.json({ code: result.error === "NONE_ALLOWED" ? "BROADCAST_NO_RECIPIENTS" : "SITE_MESSAGES_UNAVAILABLE" }, { status: result.error === "NONE_ALLOWED" ? 403 : 503 })
  return NextResponse.json(result.result, { status: 201 })
}
