import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createUnconfiguredSentinelSnapshot } from "@/lib/horizon/sentinel/contract"

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 })

  // The first slice is deliberately fail-closed. A real Microsoft Graph connector
  // requires a separately approved SENTINEL data plane, OAuth contract and secrets.
  return NextResponse.json({ snapshot: createUnconfiguredSentinelSnapshot() }, {
    headers: { "Cache-Control": "private, no-store" },
  })
}
