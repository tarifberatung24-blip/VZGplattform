import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import {
  callerRoleIn,
  isAssignableMemberRole,
  isMissingFunctionError,
  mayManageMembers,
  normalizeMemberEmail,
  planMemberRemoval,
} from "@/lib/welcome-desk/members"

export const runtime = "nodejs"

const NO_STORE = { "Cache-Control": "no-store" }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

/**
 * Team management for one organization. Every request runs with the caller's own
 * session (never the service role) and is allowed only for that organization's
 * owner/admin. Any other caller gets the same generic 403, so nothing is learned
 * about the roster or about which e-mails have accounts. RLS and the last-owner
 * trigger enforce the same rules again in the database.
 */
async function authorize(organizationId: unknown) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, response: json({ code: "AUTHENTICATION_REQUIRED" }, 401) } as const
  if (typeof organizationId !== "string" || !UUID.test(organizationId)) {
    return { ok: false, response: json({ code: "MEMBER_MANAGEMENT_FORBIDDEN" }, 403) } as const
  }
  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) return { ok: false, response: json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, 503) } as const
  const role = callerRoleIn(memberships, organizationId)
  if (!mayManageMembers(role)) return { ok: false, response: json({ code: "MEMBER_MANAGEMENT_FORBIDDEN" }, 403) } as const
  return { ok: true, supabase, user, role, organizationId } as const
}

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authorize(new URL(request.url).searchParams.get("organizationId"))
  if (!auth.ok) return auth.response
  const { supabase, user, organizationId } = auth

  const listed = await supabase.rpc("list_organization_members", { p_organization_id: organizationId })
  if (!listed.error) {
    const members = ((listed.data ?? []) as Array<{ user_id: string; role: string; email: string | null }>)
      .map((row) => ({ userId: row.user_id, role: row.role, email: row.email, self: row.user_id === user.id }))
    return json({ members, limited: false })
  }
  if (!isMissingFunctionError(listed.error)) return json({ code: "MEMBER_LIST_FAILED" }, 503)

  // Before migration 20261211000000 the roster is still readable through RLS, without e-mails.
  const { data, error } = await supabase.from("organization_members").select("user_id, role").eq("organization_id", organizationId)
  if (error) return json({ code: "MEMBER_LIST_FAILED" }, 503)
  const members = ((data ?? []) as Array<{ user_id: string; role: string }>)
    .map((row) => ({ userId: row.user_id, role: row.role, email: null, self: row.user_id === user.id }))
  return json({ members, limited: true })
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => null)) as { organizationId?: unknown; email?: unknown; role?: unknown } | null
  const auth = await authorize(body?.organizationId)
  if (!auth.ok) return auth.response
  const { supabase, user, organizationId } = auth

  const rate = checkRateLimit(`welcome-desk-add-member:${user.id}`, { limit: 30, windowMs: 60 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429, headers: { ...NO_STORE, "Retry-After": String(rate.retryAfter) } })

  const email = normalizeMemberEmail(body?.email)
  const role = body?.role ?? "worker"
  if (!email || !isAssignableMemberRole(role)) return json({ code: "MEMBER_INPUT_INVALID" }, 400)

  const { data, error } = await supabase.rpc("add_organization_member_by_email", {
    p_organization_id: organizationId,
    p_email: email,
    p_role: role,
  })
  if (error) {
    if (isMissingFunctionError(error)) return json({ code: "MEMBER_MANAGEMENT_UNAVAILABLE" }, 503)
    if (error.code === "42501") return json({ code: "MEMBER_MANAGEMENT_FORBIDDEN" }, 403)
    return json({ code: "MEMBER_ADD_FAILED" }, 503)
  }
  if (data === "added") return json({ ok: true }, 201)
  if (data === "already_member") return json({ code: "ALREADY_MEMBER" }, 409)
  if (data === "not_found") return json({ code: "USER_NOT_FOUND" }, 404)
  return json({ code: "MEMBER_ADD_FAILED" }, 503)
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => null)) as { organizationId?: unknown; userId?: unknown } | null
  const auth = await authorize(body?.organizationId)
  if (!auth.ok) return auth.response
  const { supabase, role, organizationId } = auth
  const userId = body?.userId
  if (typeof userId !== "string" || !UUID.test(userId)) return json({ code: "MEMBER_INPUT_INVALID" }, 400)

  const roster = await supabase.from("organization_members").select("user_id, role").eq("organization_id", organizationId)
  if (roster.error) return json({ code: "MEMBER_LIST_FAILED" }, 503)
  const decision = planMemberRemoval({ callerRole: role, targetUserId: userId, roster: (roster.data ?? []) as Array<{ user_id: string; role: string }> })
  if (!decision.ok) {
    const status = decision.code === "MEMBER_NOT_FOUND" ? 404 : decision.code === "LAST_OWNER" ? 409 : 403
    return json({ code: decision.code }, status)
  }

  const { data, error } = await supabase
    .from("organization_members")
    .delete()
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .select("user_id")
  if (error) {
    if (error.code === "23514") return json({ code: "LAST_OWNER" }, 409)
    return json({ code: "MEMBER_REMOVE_FAILED" }, 503)
  }
  // RLS hides a delete it does not allow: nothing removed means not permitted.
  if (!data || data.length === 0) return json({ code: "MEMBER_MANAGEMENT_FORBIDDEN" }, 403)
  return json({ ok: true })
}
