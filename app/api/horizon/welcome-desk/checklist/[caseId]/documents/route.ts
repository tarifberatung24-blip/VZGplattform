import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"

export const runtime = "nodejs"

const BUCKET = "source-documents"
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ caseId: string }> },
) {
  const { caseId } = await params
  if (!UUID.test(caseId)) return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const owned = await supabase
    .from("cases")
    .select("id")
    .eq("id", caseId)
    .eq("owner_id", user.id)
    .maybeSingle()
  if (owned.error || !owned.data) return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })

  const { data: documents, error } = await supabase
    .from("source_documents")
    .select("id, path, mime, created_at")
    .eq("owner_id", user.id)
    .eq("case_id", caseId)
    .order("created_at", { ascending: false })
  if (error) return NextResponse.json({ code: "WELCOME_DESK_DOCUMENTS_UNAVAILABLE" }, { status: 503 })
  if (!documents?.length) return NextResponse.json({ documents: [] }, { status: 200 })

  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "WELCOME_DESK_STORAGE_UNAVAILABLE" }, { status: 503 })

  const signedDocuments = await Promise.all(documents.map(async (document) => {
    const [view, download] = await Promise.all([
      admin.storage.from(BUCKET).createSignedUrl(document.path, 300),
      admin.storage.from(BUCKET).createSignedUrl(document.path, 300, { download: true }),
    ])
    if (view.error || !view.data || download.error || !download.data) return null
    return {
      id: document.id,
      name: document.path.split("/").pop() ?? "document",
      mime: document.mime,
      createdAt: document.created_at,
      viewUrl: view.data.signedUrl,
      downloadUrl: download.data.signedUrl,
    }
  }))
  if (signedDocuments.some((document) => document === null)) {
    return NextResponse.json({ code: "WELCOME_DESK_DOCUMENT_LINK_FAILED" }, { status: 503 })
  }
  return NextResponse.json({ documents: signedDocuments }, { status: 200, headers: { "Cache-Control": "no-store" } })
}
