import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { effectiveStatus, type VollmachtStatus } from "@/lib/horizon/vollmacht/mvp"

export const runtime = "nodejs"

type Row = {
  id: string
  provider_name: string
  status: string
  send_status: string
  document_reference: string
  signed_at: string | null
  created_at: string
  customer_data: { expiryDate?: string; firstName?: string; lastName?: string; mandatePurpose?: string } | null
}

/** Documents the caller may see: their own, and those of their organization. */
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const selected = await supabase
    .from("vollmacht_documents")
    .select("id,provider_name,status,send_status,document_reference,signed_at,created_at,customer_data,organization_id")
    .order("created_at", { ascending: false })
    .limit(100)

  let rows = selected.data as Row[] | null
  let error = selected.error
  if (error && (error.code === "42703" || error.code === "PGRST204")) {
    const fallback = await supabase
      .from("vollmacht_documents")
      .select("id,provider_name,status,send_status,document_reference,signed_at,created_at,customer_data")
      .order("created_at", { ascending: false })
      .limit(100)
    rows = fallback.data as Row[] | null
    error = fallback.error
  }
  if (error) return NextResponse.json({ code: "VOLLMACHT_LIST_UNAVAILABLE" }, { status: 503 })

  const documents = (rows ?? []).map((row) => {
    const status = effectiveStatus({
      status: row.status,
      expiryDate: row.customer_data?.expiryDate || null,
    })
    return {
      id: row.id,
      providerName: row.provider_name,
      reference: row.document_reference,
      status: status as VollmachtStatus | "unknown",
      sendStatus: row.send_status,
      purpose: row.customer_data?.mandatePurpose ?? null,
      customerName: `${row.customer_data?.firstName ?? ""} ${row.customer_data?.lastName ?? ""}`.trim(),
      signedAt: row.signed_at,
      createdAt: row.created_at,
    }
  })
  return NextResponse.json({ documents }, { headers: { "Cache-Control": "no-store" } })
}
