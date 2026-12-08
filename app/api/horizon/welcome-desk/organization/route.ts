import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { isWelcomeDeskStaffRole } from "@/lib/welcome-desk/access"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { normalizeOrganizationName } from "@/lib/welcome-desk/organization-copy"

export const runtime = "nodejs"

/**
 * First-run company creation for an employer who has no organization yet.
 * Calls the existing `create_organization` RPC with the caller's own session, so
 * the database makes the caller the first owner atomically. No service role.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`welcome-desk-create-org:${user.id}`, { limit: 5, windowMs: 60 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const body = (await request.json().catch(() => null)) as { name?: unknown } | null
  const name = normalizeOrganizationName(body?.name)
  if (!name) return NextResponse.json({ code: "ORGANIZATION_NAME_INVALID" }, { status: 400 })

  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  // Idempotent for double clicks and retries: a staff member already has a company.
  if (memberships.some((membership) => isWelcomeDeskStaffRole(membership.role))) {
    return NextResponse.json({ code: "ORGANIZATION_ALREADY_EXISTS" }, { status: 409 })
  }

  const { data, error } = await supabase.rpc("create_organization", { p_name: name })
  if (error || typeof data !== "string") {
    console.error("[welcome-desk] create_organization failed", error?.code ?? "no-id")
    return NextResponse.json({ code: "ORGANIZATION_CREATE_FAILED" }, { status: 503 })
  }
  return NextResponse.json({ ok: true, organizationId: data }, { status: 201, headers: { "Cache-Control": "no-store" } })
}
