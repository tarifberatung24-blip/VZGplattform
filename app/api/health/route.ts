import { NextResponse } from "next/server"
import { readPlatformStatus } from "@/lib/horizon/platform/status"
import { resolveSmtpConfig } from "@/lib/horizon/connectors/store"

export const dynamic = "force-dynamic"

/**
 * The deployment's own readiness. The value is computed by
 * `lib/horizon/platform/status.ts`, which the admin Platform screen reads too, so
 * the probe and the console cannot disagree about whether a capability is on.
 * Booleans and names only — no host, username or key is ever read into it.
 *
 * The outbound-mail capability is resolved the same way a real send resolves it:
 * a connector saved in the admin console wins, the environment is the fallback.
 * Without that, the probe would report `send: false` on a deployment the owner had
 * just configured from the console — the exact disagreement this probe exists to
 * prevent.
 */
export async function GET() {
  const smtp = await resolveSmtpConfig()
  return NextResponse.json(
    readPlatformStatus(process.env, { configured: smtp.config.ok, source: smtp.source }),
    { headers: { "Cache-Control": "no-store" } },
  )
}
