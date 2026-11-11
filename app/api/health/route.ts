import { NextResponse } from "next/server"
import { readPlatformStatus } from "@/lib/horizon/platform/status"

export const dynamic = "force-dynamic"

/**
 * The deployment's own readiness. The value is computed by
 * `lib/horizon/platform/status.ts`, which the admin Platform screen reads too, so
 * the probe and the console cannot disagree about whether a capability is on.
 * Booleans and names only — no host, username or key is ever read into it.
 */
export async function GET() {
  return NextResponse.json(readPlatformStatus(), {
    headers: { "Cache-Control": "no-store" },
  })
}
