import { NextResponse, type NextRequest } from "next/server"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { openInvite } from "@/lib/welcome-desk/invite-upload"
import { hashInviteToken } from "@/lib/welcome-desk/pilot"
import { acknowledgeSharedDocument, workerSharedDocumentUrl } from "@/lib/welcome-desk/shared-documents-server"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const INVITE_TOKEN_HEADER = "x-welcome-desk-invite"

/**
 * Worker: opens a document the employer shared. The worker app posts the token
 * in a header and follows the returned short-lived link, so the token never
 * lands in a URL of this route.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 })
  const token = request.headers.get(INVITE_TOKEN_HEADER) ?? ""
  const invite = await openInvite(token)
  if (!invite) return NextResponse.json({ code: "WELCOME_DESK_INVITE_INVALID" }, { status: 404 })
  const rate = await checkRateLimitDurable(`welcome-desk-shared-open:${hashInviteToken(token)}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
  const url = await workerSharedDocumentUrl(invite.caseId, invite.ownerId, id, request.nextUrl.searchParams.get("download") === "1")
  if (!url) return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 })
  return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } })
}

/** Worker: confirms receipt of a shared document. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 })
  const token = request.headers.get(INVITE_TOKEN_HEADER) ?? ""
  const invite = await openInvite(token)
  if (!invite) return NextResponse.json({ code: "WELCOME_DESK_INVITE_INVALID" }, { status: 404 })
  const rate = await checkRateLimitDurable(`welcome-desk-shared-ack:${hashInviteToken(token)}`, { limit: 30, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
  const result = await acknowledgeSharedDocument(invite.caseId, invite.ownerId, id, token)
  if (result.ok) return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } })
  return NextResponse.json({ code: result.error }, { status: result.error === "NOT_FOUND" ? 404 : 503 })
}
