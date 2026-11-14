import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"
import { renderLockedLegalText, type ApprovedTemplate } from "@/lib/horizon/vollmacht/template"
import { vollmachtDraftSchema } from "@/lib/horizon/vollmacht/schema"
import type { RepresentativeSnapshot } from "@/lib/horizon/vollmacht/representatives"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const { data: document, error } = await supabase
    .from("vollmacht_documents")
    .select("id,user_id,template_id,provider_name,provider_category,provider_contact_email,representative_snapshot,customer_data,authority_scope,template_version,status,document_reference,draft_sha256,document_sha256,storage_path,signed_at,send_status")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle()
  if (error || !document) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_FOUND" }, { status: 404 })
  if (!document.storage_path) return NextResponse.json({ code: "VOLLMACHT_PDF_UNAVAILABLE" }, { status: 404 })
  const { data: file, error: urlError } = await supabase.storage.from("generated-documents").createSignedUrl(document.storage_path, 120, { download: `${document.document_reference}.pdf` })
  if (urlError || !file?.signedUrl) return NextResponse.json({ code: "VOLLMACHT_PDF_UNAVAILABLE" }, { status: 503 })

  let legalText: string | null = null
  if (document.status === "draft") {
    const { data: template } = await supabase.from("vollmacht_templates").select("id,template_key,version,legal_text,authority_scope,review_status,approved_at,expires_at").eq("id", document.template_id).maybeSingle()
    const representative = document.representative_snapshot as RepresentativeSnapshot
    const representativeInput = representative.kind === "vzg-consult"
      ? { kind: "vzg-consult" as const }
      : { kind: "other" as const, firstName: representative.firstName, lastName: representative.lastName, organization: representative.organization ?? "", address: representative.address, email: representative.email, phone: representative.phone }
    const input = vollmachtDraftSchema.safeParse({
      locale: "de",
      templateId: document.template_id,
      providerCategory: document.provider_category,
      providerName: document.provider_name,
      providerContactEmail: document.provider_contact_email ?? "",
      representative: representativeInput,
      customer: document.customer_data,
      authorityScope: document.authority_scope,
    })
    if (template && input.success) {
      try { legalText = renderLockedLegalText(template as ApprovedTemplate, input.data) } catch { legalText = null }
    }
  }

  return NextResponse.json({
    document: {
      id: document.id,
      status: document.status,
      templateVersion: document.template_version,
      documentReference: document.document_reference,
      draftSha256: document.draft_sha256,
      sha256: document.document_sha256,
      signedAt: document.signed_at,
      sendStatus: document.send_status,
      providerName: document.provider_name,
      providerContactEmail: document.provider_contact_email,
      legalText,
    },
    downloadUrl: file.signedUrl,
  })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const { data: document, error } = await supabase.from("vollmacht_documents").select("storage_path").eq("id", id).eq("user_id", user.id).maybeSingle()
  if (error || !document) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_FOUND" }, { status: 404 })
  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_DELETE_UNAVAILABLE" }, { status: 503 })
  if (document.storage_path) {
    const { error: storageError } = await serviceDb.storage.from("generated-documents").remove([document.storage_path])
    if (storageError) return NextResponse.json({ code: "VOLLMACHT_DELETE_FAILED" }, { status: 503 })
  }
  const { error: deleteError } = await serviceDb.from("vollmacht_documents").delete().eq("id", id).eq("user_id", user.id)
  if (deleteError) return NextResponse.json({ code: "VOLLMACHT_DELETE_FAILED" }, { status: 503 })
  return NextResponse.json({ status: "deleted" })
}
