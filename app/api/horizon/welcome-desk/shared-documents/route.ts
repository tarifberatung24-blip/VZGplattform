import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { parseShareForm } from "@/lib/welcome-desk/shared-documents"
import { listSharedDocuments, shareDocument, type ShareFailure } from "@/lib/welcome-desk/shared-documents-server"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function failure(error: ShareFailure | string): NextResponse {
  const status = error === "SHARE_NOT_CONFIGURED" || error === "SHARE_UNAVAILABLE" || error === "STORAGE_NOT_CONFIGURED" ? 503
    : error === "CASE_NOT_FOUND" || error === "NOT_FOUND" ? 404
      : error === "CASE_FORBIDDEN" ? 403
        : error === "CASE_WITHOUT_ORGANIZATION" ? 409
          : error === "UPLOAD_FAILED" ? 502
            : 400
  return NextResponse.json({ code: error }, { status, headers: { "Cache-Control": "no-store" } })
}

async function signedInClient() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user ? { supabase, userId: user.id } : null
}

/** Staff: documents shared with one worker (`?caseId=`). */
export async function GET(request: Request) {
  const session = await signedInClient()
  if (!session) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const caseId = new URL(request.url).searchParams.get("caseId") ?? ""
  if (!UUID.test(caseId)) return failure("CASE_INVALID")
  const result = await listSharedDocuments(session.supabase, session.userId, caseId)
  return result.ok ? NextResponse.json({ documents: result.documents }, { headers: { "Cache-Control": "no-store" } }) : failure(result.error)
}

/** Staff: shares a file with one worker (multipart: caseId, title, kind, requiresAck, file). */
export async function POST(request: Request) {
  const session = await signedInClient()
  if (!session) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const form = await request.formData().catch(() => null)
  if (!form) return failure("FILE_REQUIRED")
  const parsed = parseShareForm(form)
  if (!parsed.ok) return failure(parsed.error)
  const result = await shareDocument(session.supabase, session.userId, parsed)
  return result.ok ? NextResponse.json({ document: result.document }, { status: 201 }) : failure(result.error)
}
