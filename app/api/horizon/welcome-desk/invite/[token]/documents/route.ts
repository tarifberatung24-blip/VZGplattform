import { NextResponse } from "next/server"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { saveInvitedDocument } from "@/lib/welcome-desk/invite-upload"
import { hashInviteToken, isInviteToken } from "@/lib/welcome-desk/pilot"

export const runtime = "nodejs"

/**
 * Worker upload through the case document intake. The token stands in for a
 * session: the file is checked with the same rules and stored on the case
 * owner's path. Krankenkasse requires a separate Art. 9 consent on this request.
 */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isInviteToken(token)) return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 })
  const rate = await checkRateLimitDurable(`welcome-desk-upload:${hashInviteToken(token)}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })

  const form = await request.formData().catch(() => null)
  const result = await saveInvitedDocument({
    token,
    step: String(form?.get("step") ?? ""),
    consent: form?.get("consent"),
    file: form?.get("file"),
  })
  if (result.ok) return NextResponse.json({ ok: true }, { status: 201 })
  const status = result.error === "NOT_FOUND" ? 404
    : result.error === "ART9_CONSENT_REQUIRED" ? 409
    : result.error === "UPLOAD_LIMIT_REACHED" ? 409
    : result.error === "STORAGE_NOT_CONFIGURED" ? 503
    : result.error === "UPLOAD_FAILED" ? 502
    : 400
  return NextResponse.json({ code: result.error }, { status })
}
