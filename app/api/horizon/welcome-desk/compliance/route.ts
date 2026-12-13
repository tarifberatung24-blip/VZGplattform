import { NextResponse } from "next/server"
import { loadComplianceCounts } from "@/lib/welcome-desk/compliance-server"
import { requireTrainingStaff } from "@/lib/welcome-desk/training-route"

export const runtime = "nodejs"

/** Staff: open trainings, rules, receipts and deadlines per worker case of the staff's organizations. */
export async function GET() {
  const staff = await requireTrainingStaff()
  if (!staff.ok) return staff.response
  const result = await loadComplianceCounts(staff.supabase, staff.organizationIds)
  if (!result.ok) return NextResponse.json({ code: "COMPLIANCE_UNAVAILABLE" }, { status: 503 })
  return NextResponse.json({ counts: result.counts }, { headers: { "Cache-Control": "no-store" } })
}
