import { NextResponse } from "next/server"
import { secretMatches } from "@/lib/affiliate/operator-auth"
import { sweepExpiredPendingUploads } from "@/lib/horizon/intake/pending-upload-sweeper"
import { createAdminClient } from "@/lib/office/supabase/admin"

export const runtime = "nodejs"

/**
 * Sweeps expired, never-finalized direct uploads (docs/DIRECT_UPLOADS.md).
 *
 * Auth: `x-horizon-cron-secret` must equal NOTIFICATIONS_CRON_SECRET, the same
 * secret the existing GitHub Actions crons send. Without it the route is
 * disabled (503), never open. Nothing schedules it yet; run it manually or add
 * a step to an existing workflow after owner approval. Counts only in the
 * response.
 */
const CRON_SECRET_HEADER = "x-horizon-cron-secret"

function readCronSecret(): string | null {
  const value = process.env.NOTIFICATIONS_CRON_SECRET?.trim()
  return value && value.length >= 16 ? value : null
}

export async function POST(request: Request) {
  const expected = readCronSecret()
  if (!expected) return NextResponse.json({ code: "SWEEP_CRON_NOT_CONFIGURED" }, { status: 503 })
  if (!secretMatches(request.headers.get(CRON_SECRET_HEADER), expected)) {
    return NextResponse.json({ code: "UNAUTHORIZED" }, { status: 401 })
  }
  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "SERVICE_CLIENT_UNAVAILABLE" }, { status: 503 })

  try {
    const result = await sweepExpiredPendingUploads(admin)
    return NextResponse.json(result, {
      status: result.failed > 0 ? 500 : 200,
      headers: { "Cache-Control": "no-store" },
    })
  } catch {
    return NextResponse.json({ code: "PENDING_UPLOADS_UNAVAILABLE" }, { status: 503 })
  }
}
