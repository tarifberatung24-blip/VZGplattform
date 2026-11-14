import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const { data: document } = await supabase.from("vollmacht_documents").select("id,status").eq("id", id).eq("user_id", user.id).maybeSingle()
  if (!document) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_FOUND" }, { status: 404 })
  if (document.status !== "signed") return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_REVOKEABLE" }, { status: 409 })
  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_STORAGE_UNAVAILABLE" }, { status: 503 })
  const { error } = await serviceDb.rpc("revoke_vollmacht_document", { p_document_id: id, p_user_id: user.id, p_event_id: crypto.randomUUID() })
  if (error) return NextResponse.json({ code: "VOLLMACHT_REVOCATION_FAILED" }, { status: 409 })
  return NextResponse.json({ status: "revoked", noticeSent: false })
}
