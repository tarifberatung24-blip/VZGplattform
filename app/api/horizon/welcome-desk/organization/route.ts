import { NextResponse } from "next/server"

export const runtime = "nodejs"

/**
 * Self-service company creation is disabled.
 *
 * It let any signed-in user type a company name, become its owner and open the
 * Welcome Desk (tenant/privilege escalation). Organizations are now set up by
 * the platform operator; workers and staff are added by the organization's
 * owner/admin (organization_members RLS). Migration
 * 20261210230000_restrict_create_organization.sql also revokes the RPC from
 * `authenticated` so it cannot be called directly through the Data API.
 */
export async function POST() {
  return NextResponse.json({ code: "ORGANIZATION_SELF_SERVICE_DISABLED" }, { status: 403, headers: { "Cache-Control": "no-store" } })
}
