import { NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"

const NOTIFICATION_SELECT = "id,kind,title,body,candidate_id,read_at,created_at"
const markReadSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict()

/** A missing table (migration not yet applied) is reported as unavailable, never as "no notifications". */
function unavailable(error: { code?: string; message?: string }) {
  const missing = error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? "")
  return NextResponse.json(
    { code: missing ? "NOTIFICATIONS_NOT_PROVISIONED" : "NOTIFICATIONS_UNAVAILABLE" },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  )
}

/**
 * Welcome Desk manager inbox (audit M6). Reads the caller's own in-app
 * notifications through the session client, so RLS limits rows to the recipient.
 */
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const rate = checkRateLimit(`welcome-desk-notifications:read:${user.id}`, { limit: 120, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429 })

  const { data, error } = await supabase
    .from("welcome_desk_notifications")
    .select(NOTIFICATION_SELECT)
    .eq("recipient_user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50)
  if (error) return unavailable(error)
  const notifications = data ?? []
  return NextResponse.json(
    { notifications, unread: notifications.filter((row) => !row.read_at).length },
    { headers: { "Cache-Control": "no-store" } },
  )
}

/**
 * Mark the caller's own notifications as read. `authenticated` has no UPDATE grant
 * on the table, so the write goes through the service role, strictly scoped to
 * `recipient_user_id = caller`.
 */
export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const parsed = markReadSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })
  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "NOTIFICATIONS_UNAVAILABLE" }, { status: 503 })
  const { error } = await admin
    .from("welcome_desk_notifications")
    .update({ read_at: new Date().toISOString() } as never)
    .eq("recipient_user_id", user.id)
    .in("id", parsed.data.ids)
    .is("read_at", null)
  if (error) return unavailable(error)
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } })
}
