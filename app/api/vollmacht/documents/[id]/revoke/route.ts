import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const { data: document } = await supabase.from("vollmacht_documents").select("id,user_id,status").eq("id", id).maybeSingle()
  if (!document) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_FOUND" }, { status: 404 })
  if (document.status !== "signed") return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_REVOKEABLE" }, { status: 409 })
  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_STORAGE_UNAVAILABLE" }, { status: 503 })
  const eventId = crypto.randomUUID()
  const logged = await serviceDb.rpc("revoke_vollmacht_as_actor", {
    p_document_id: id,
    p_owner_id: document.user_id,
    p_actor_id: user.id,
    p_event_id: eventId,
  })
  if (logged.error && (logged.error.code === "42883" || logged.error.code === "PGRST202")) {
    if (document.user_id !== user.id) return NextResponse.json({ code: "VOLLMACHT_MIGRATION_REQUIRED" }, { status: 503 })
    const fallback = await serviceDb.rpc("revoke_vollmacht_document", { p_document_id: id, p_user_id: user.id, p_event_id: eventId })
    if (fallback.error) return NextResponse.json({ code: "VOLLMACHT_REVOCATION_FAILED" }, { status: 409 })
  } else if (logged.error) {
    return NextResponse.json({ code: "VOLLMACHT_REVOCATION_FAILED" }, { status: 409 })
  }
  return NextResponse.json({ status: "revoked", noticeSent: false })
}
