import "server-only"
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { isWelcomeDeskStaffRole } from "./access"
import { loadWelcomeDeskMemberships, type WelcomeDeskSupabaseClient } from "./server-access"
import type { TrainingFailure } from "./training-server"

/** Shared guard for the staff Training Center routes: signed in and staff somewhere. */
export async function requireTrainingStaff(): Promise<
  | { ok: true; supabase: WelcomeDeskSupabaseClient; userId: string; organizationIds: string[]; adminOrganizationIds: string[] }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, response: NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 }) }
  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) return { ok: false, response: NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 }) }
  const staff = memberships.filter((membership) => isWelcomeDeskStaffRole(membership.role))
  if (staff.length === 0) return { ok: false, response: NextResponse.json({ code: "WELCOME_DESK_AGENCY_ACCESS_REQUIRED" }, { status: 403 }) }
  return {
    ok: true,
    supabase,
    userId: user.id,
    organizationIds: staff.map((membership) => membership.organizationId),
    adminOrganizationIds: staff.filter((membership) => membership.role === "owner" || membership.role === "admin").map((membership) => membership.organizationId),
  }
}

export function trainingFailureResponse(error: TrainingFailure | string): NextResponse {
  const status = error === "TRAINING_NOT_CONFIGURED" || error === "TRAINING_UNAVAILABLE" ? 503
    : error === "TRAINING_NOT_FOUND" ? 404
      : error === "TRAINING_FORBIDDEN" ? 403
        : error === "SOURCE_NOT_APPROVED" ? 409
          : 400
  return NextResponse.json({ code: error }, { status, headers: { "Cache-Control": "no-store" } })
}
