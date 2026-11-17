import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"
import { trustedClientIp } from "@/lib/horizon/vollmacht/ip-evidence"
import { vollmachtSignSchema } from "@/lib/horizon/vollmacht/schema"
import { vollmachtStoragePath } from "@/lib/horizon/vollmacht/storage-path"
import { appendSignatureEvidencePdf, createVollmachtPdf, germanSigningDate, renderLockedLegalText, sha256, type ApprovedTemplate } from "@/lib/horizon/vollmacht/template"
import { isMandatePurpose, parseDrawnSignature, withMandatePurpose } from "@/lib/horizon/vollmacht/mvp"
import type { VollmachtDraftInput } from "@/lib/horizon/vollmacht/schema"
import type { RepresentativeSnapshot } from "@/lib/horizon/vollmacht/representatives"
import { vollmachtSignatureConsent } from "@/lib/horizon/vollmacht/copy"
import { campaignAttributionFromMetadata } from "@/lib/horizon/vollmacht/campaign-attribution"
import { writeVollmachtCampaignEvent } from "@/lib/horizon/vollmacht/campaign-events"

export const runtime = "nodejs"

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const parsed = vollmachtSignSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_SIGNATURE_CONFIRMATION" }, { status: 400 })
  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_STORAGE_UNAVAILABLE" }, { status: 503 })

  const { data: document, error: documentError } = await supabase
    .from("vollmacht_documents")
    .select("id,user_id,case_id,provider_id,template_id,template_version,provider_category,provider_name,provider_contact_email,representative_snapshot,customer_data,authority_scope,status,document_reference,draft_sha256,storage_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle()
  if (documentError || !document) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_FOUND" }, { status: 404 })
  if (document.status !== "draft" || !document.storage_path || !document.draft_sha256) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_SIGNABLE" }, { status: 409 })
  const expectedDraftPath = vollmachtStoragePath({ userId: user.id, caseId: document.case_id, documentId: id, artifact: "draft" })
  if (document.storage_path !== expectedDraftPath) return NextResponse.json({ code: "VOLLMACHT_STORAGE_PATH_INVALID" }, { status: 409 })

  const { data: template, error: templateError } = await supabase
    .from("vollmacht_templates")
    .select("id,template_key,version,legal_text,authority_scope,review_status,approved_at,expires_at")
    .eq("id", document.template_id)
    .maybeSingle()
  if (templateError || !template || template.review_status !== "approved" || template.version !== document.template_version || !template.approved_at || (template.expires_at && Date.parse(template.expires_at) <= Date.now())) {
    return NextResponse.json({ code: "VOLLMACHT_TEMPLATE_NOT_APPROVED" }, { status: 409 })
  }
  if ((document.authority_scope as string[]).some((scope) => !(template.authority_scope as string[]).includes(scope))) {
    return NextResponse.json({ code: "VOLLMACHT_SCOPE_NOT_APPROVED" }, { status: 409 })
  }

  const customer = document.customer_data as { firstName?: string; lastName?: string }
  const expectedName = `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim().replace(/\s+/g, " ")
  const givenName = parsed.data.signatureName.trim().replace(/\s+/g, " ")
  if (givenName.normalize("NFKC").toLocaleLowerCase("de-DE") !== expectedName.normalize("NFKC").toLocaleLowerCase("de-DE")) {
    return NextResponse.json({ code: "SIGNATURE_NAME_MISMATCH" }, { status: 400 })
  }
  if (parsed.data.reviewedSha256 !== document.draft_sha256) return NextResponse.json({ code: "DOCUMENT_CHANGED_REVIEW_AGAIN" }, { status: 409 })
  const drawn = parseDrawnSignature(parsed.data.signaturePng, sha256)
  if (!drawn) return NextResponse.json({ code: "SIGNATURE_IMAGE_INVALID" }, { status: 400 })

  const { data: draftFile, error: downloadError } = await supabase.storage.from("generated-documents").download(document.storage_path)
  if (downloadError || !draftFile) return NextResponse.json({ code: "VOLLMACHT_PDF_UNAVAILABLE" }, { status: 503 })
  const draftBytes = new Uint8Array(await draftFile.arrayBuffer())
  if (sha256(draftBytes) !== document.draft_sha256) return NextResponse.json({ code: "DOCUMENT_HASH_MISMATCH" }, { status: 409 })

  const signedAt = new Date()
  const { text: consentText, version: consentVersion } = vollmachtSignatureConsent(parsed.data.locale)
  const representative = document.representative_snapshot as RepresentativeSnapshot
  const customerData = document.customer_data as VollmachtDraftInput["customer"]
  const representativeInput = representative.kind === "vzg-consult"
    ? { kind: "vzg-consult" as const }
    : { kind: "other" as const, firstName: representative.firstName, lastName: representative.lastName, organization: representative.organization ?? "", address: representative.address, email: representative.email, phone: representative.phone }
  const draftInput: VollmachtDraftInput = {
    locale: parsed.data.locale,
    templateId: document.template_id,
    providerId: document.provider_id,
    providerCategory: document.provider_category,
    providerName: document.provider_name,
    providerContactEmail: document.provider_contact_email ?? "",
    representative: representativeInput,
    customer: customerData,
    authorityScope: document.authority_scope as VollmachtDraftInput["authorityScope"],
  }
  let signedBytes: Uint8Array
  try {
    const storedPurpose = (customerData as { mandatePurpose?: unknown }).mandatePurpose
    const purpose = isMandatePurpose(storedPurpose) ? storedPurpose : "auskunft"
    const signedLegalText = withMandatePurpose(renderLockedLegalText(template as ApprovedTemplate, draftInput, signedAt), purpose)
    const identifiers = [
      ["Kundennummer", customerData.customerNumber],
      ["Vertragsnummer", customerData.contractNumber],
      ["Zählernummer", customerData.meterNumber],
      ["MaLo-ID", customerData.maloId],
      ["Versichertennummer / Kindergeldnummer", customerData.insuranceNumber],
      ...customerData.additionalIdentifiers.map((identifier) => [identifier.label, identifier.value]),
    ].flatMap(([label, value]) => value ? [{ label: String(label), value: String(value) }] : [])
    const unsignedPdf = await createVollmachtPdf({
      title: "Vollmacht",
      provider: document.provider_name,
      customerName: `${customerData.firstName} ${customerData.lastName}`,
      customerAddress: `${customerData.street}, ${customerData.postalCode} ${customerData.city}`,
      customerEmail: customerData.email,
      birthDate: customerData.birthDate || undefined,
      customerIdentifiers: identifiers,
      representativeName: representative.name,
      representativeOrganization: representative.organization,
      representativeAddress: representative.address,
      representativeEmail: representative.email,
      representativePhone: representative.phone,
      legalText: signedLegalText,
      documentReference: document.document_reference,
    })
    signedBytes = await appendSignatureEvidencePdf(unsignedPdf, {
      name: givenName,
      signingDate: germanSigningDate(signedAt),
      consentText,
      consentVersion,
      documentReference: document.document_reference,
      reviewedDraftSha256: document.draft_sha256,
      signaturePng: drawn.bytes,
      method: "simple_electronic",
    })
  } catch {
    return NextResponse.json({ code: "VOLLMACHT_PDF_SIGNING_FAILED" }, { status: 500 })
  }

  const signedHash = sha256(signedBytes)
  const signedPath = vollmachtStoragePath({ userId: user.id, caseId: document.case_id, documentId: id, artifact: "signed" })
  const { error: uploadError } = await supabase.storage.from("generated-documents").upload(signedPath, signedBytes, { contentType: "application/pdf", upsert: false })
  if (uploadError) return NextResponse.json({ code: "VOLLMACHT_PDF_STORAGE_FAILED" }, { status: 503 })

  await serviceDb.from("vollmacht_documents").update({
    signature_method: "simple_electronic",
    signature_image_sha256: drawn.sha256,
  }).eq("id", id).eq("user_id", user.id).eq("status", "draft")

  const eventId = crypto.randomUUID()
  const { error: signError } = await serviceDb.rpc("complete_vollmacht_signature", {
    p_document_id: id,
    p_user_id: user.id,
    p_signed_at: signedAt.toISOString(),
    p_signature_name: givenName,
    p_event_id: eventId,
    p_consent_text: consentText,
    p_consent_version: consentVersion,
    p_draft_sha256: document.draft_sha256,
    p_document_sha256: signedHash,
    p_storage_path: signedPath,
    p_signing_ip: trustedClientIp(request),
    p_user_agent: request.headers.get("user-agent") ?? "",
    p_email_verified: Boolean(user.email_confirmed_at),
    p_gps_latitude: parsed.data.location?.latitude ?? null,
    p_gps_longitude: parsed.data.location?.longitude ?? null,
    p_gps_accuracy_m: parsed.data.location?.accuracyM ?? null,
    p_gps_consent: parsed.data.locationConsent,
  })
  if (signError) {
    await serviceDb.storage.from("generated-documents").remove([signedPath])
    return NextResponse.json({ code: "SIGNATURE_SAVE_FAILED" }, { status: 409 })
  }

  await serviceDb.storage.from("generated-documents").remove([document.storage_path])
  await writeVollmachtCampaignEvent({ userId: user.id, event: "signed", locale: parsed.data.locale, referenceId: id, attribution: campaignAttributionFromMetadata(user.user_metadata) })
  return NextResponse.json({ status: "signed", signedAt: signedAt.toISOString(), localSigningDate: germanSigningDate(signedAt), sha256: signedHash, signatureEventId: eventId })
}
