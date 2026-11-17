import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"
import { canMarkReadyToSend, effectiveStatus } from "@/lib/horizon/vollmacht/mvp"

export const runtime = "nodejs"

/** Marks a signed Vollmacht ready for a later send. Nothing is transmitted. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const { data: document } = await supabase
    .from("vollmacht_documents")
    .select("id,user_id,status,send_status,provider_name,customer_data")
    .eq("id", id)
    .maybeSingle()
  if (!document) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_FOUND" }, { status: 404 })
  const expiry = (document.customer_data as { expiryDate?: string } | null)?.expiryDate ?? null
  const status = effectiveStatus({ status: document.status, expiryDate: expiry || null })
  if (!canMarkReadyToSend({ status, providerName: document.provider_name, sendStatus: document.send_status })) {
    return NextResponse.json({ code: "VOLLMACHT_NOT_READY" }, { status: 409 })
  }

  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_STORAGE_UNAVAILABLE" }, { status: 503 })
  const { error } = await serviceDb.rpc("mark_vollmacht_ready_to_send", {
    p_document_id: id,
    p_owner_id: document.user_id,
    p_event_id: crypto.randomUUID(),
    p_actor_id: user.id,
  })
  if (error) {
    const missing = error.code === "42883" || error.code === "PGRST202"
    return NextResponse.json({ code: missing ? "VOLLMACHT_MIGRATION_REQUIRED" : "VOLLMACHT_NOT_READY" }, { status: missing ? 503 : 409 })
  }
  return NextResponse.json({ sendStatus: "ready_to_send", sent: false })
}
