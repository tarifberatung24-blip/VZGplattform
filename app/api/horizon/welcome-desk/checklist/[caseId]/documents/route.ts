import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { authorizeWelcomeDeskCase } from "@/lib/welcome-desk/server-access"
import { WELCOME_DESK_ART9_FACT } from "@/lib/welcome-desk/pilot"
import { buildDocumentEvidence } from "@/lib/welcome-desk/document-evidence"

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

  const authorization = await authorizeWelcomeDeskCase(supabase, user.id, caseId)
  if (authorization.kind === "unavailable") {
    return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  }
  if (authorization.kind !== "allowed") {
    return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
  }

  const { data: documents, error } = await supabase
    .from("source_documents")
    .select("id, path, mime, created_at, size_bytes, sha256, status")
    .eq("owner_id", authorization.caseRecord.owner_id)
    .eq("case_id", caseId)
    .order("created_at", { ascending: false })
  if (error) return NextResponse.json({ code: "WELCOME_DESK_DOCUMENTS_UNAVAILABLE" }, { status: 503 })
  if (!documents?.length) return NextResponse.json({ documents: [] }, { status: 200 })

  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "WELCOME_DESK_STORAGE_UNAVAILABLE" }, { status: 503 })

  const [userConsent, userAuditEvents] = await Promise.all([
    supabase
      .from("extracted_facts")
      .select("value")
      .eq("owner_id", authorization.caseRecord.owner_id)
      .eq("case_id", caseId)
      .eq("key", WELCOME_DESK_ART9_FACT)
      .order("created_at", { ascending: false }),
    supabase
      .from("audit_events")
      .select("created_at, metadata")
      .eq("case_id", caseId)
      .eq("action", "document_intake_added")
      .order("created_at", { ascending: false }),
  ])
  const userAuditCoversDocuments = documents.every((document) => (
    userAuditEvents.data?.some((event) => {
      const metadata = event.metadata
      return metadata !== null
        && typeof metadata === "object"
        && !Array.isArray(metadata)
        && "document_id" in metadata
        && metadata.document_id === document.id
    })
  ))
  const [adminConsent, adminAuditEvents] = await Promise.all([
    userConsent.error || !userConsent.data?.length
      ? admin
          .from("extracted_facts")
          .select("value")
          .eq("owner_id", authorization.caseRecord.owner_id)
          .eq("case_id", caseId)
          .eq("key", WELCOME_DESK_ART9_FACT)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: userConsent.data, error: null }),
    userAuditEvents.error || !userAuditCoversDocuments
      ? admin
          .from("audit_events")
          .select("created_at, metadata")
          .eq("case_id", caseId)
          .eq("action", "document_intake_added")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: userAuditEvents.data, error: null }),
  ])
  if (adminConsent.error || adminAuditEvents.error) {
    return NextResponse.json({ code: "WELCOME_DESK_EVIDENCE_UNAVAILABLE" }, { status: 503 })
  }
  const consentFact = adminConsent.data?.[0] ?? null
  const auditEvents = adminAuditEvents.data ?? []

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
      evidence: buildDocumentEvidence({
        document,
        consentFact,
        auditEvents,
      }),
      viewUrl: view.data.signedUrl,
      downloadUrl: download.data.signedUrl,
    }
  }))
  if (signedDocuments.some((document) => document === null)) {
    return NextResponse.json({ code: "WELCOME_DESK_DOCUMENT_LINK_FAILED" }, { status: 503 })
  }
  return NextResponse.json({ documents: signedDocuments }, { status: 200, headers: { "Cache-Control": "no-store" } })
}
