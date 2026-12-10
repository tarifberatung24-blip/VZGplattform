import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { resolveAgencyAccess } from "@/lib/welcome-desk/workspace-access"

export const runtime = "nodejs"

/**
 * Which workspaces the signed-in person has: always "personal", plus "agency"
 * only with a real organization membership. Read with the caller's own session
 * (RLS shows only their own membership rows). Fails closed.
 */
export async function GET() {
  const headers = { "Cache-Control": "no-store" }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ agency: "none" }, { headers })
  const access = resolveAgencyAccess(await loadWelcomeDeskMemberships(supabase, user.id))
  return NextResponse.json({ agency: access.kind }, { headers })
}
