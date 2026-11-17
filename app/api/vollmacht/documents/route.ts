import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"
import { CaseEngineRepository } from "@/lib/horizon/case/repository"
import { vollmachtStoragePath } from "@/lib/horizon/vollmacht/storage-path"
import { vollmachtDraftSchema } from "@/lib/horizon/vollmacht/schema"
import { createRepresentativeSnapshot } from "@/lib/horizon/vollmacht/representatives"
import { createVollmachtPdf, renderLockedLegalText, sha256, type ApprovedTemplate } from "@/lib/horizon/vollmacht/template"
import { campaignAttributionFromMetadata } from "@/lib/horizon/vollmacht/campaign-attribution"
import { writeVollmachtCampaignEvent } from "@/lib/horizon/vollmacht/campaign-events"
import { withMandatePurpose } from "@/lib/horizon/vollmacht/mvp"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const rate = checkRateLimit(`vollmacht-create:${user.id}`, { limit: 8, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "RATE_LIMITED", retryAfter: rate.retryAfter }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })

  const parsed = vollmachtDraftSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_VOLLMACHT_DATA" }, { status: 400 })

  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_STORAGE_UNAVAILABLE" }, { status: 503 })
  const { data: template, error: templateError } = await supabase
    .from("vollmacht_templates")
    .select("id,template_key,provider_category,version,legal_text,authority_scope,review_status,approved_at,expires_at")
    .eq("id", parsed.data.templateId)
    .eq("provider_category", parsed.data.providerCategory)
    .eq("language", "de")
    .eq("review_status", "approved")
    .maybeSingle()
  if (templateError) return NextResponse.json({ code: "VOLLMACHT_TEMPLATE_UNAVAILABLE" }, { status: 503 })
  if (!template) return NextResponse.json({ code: "VOLLMACHT_TEMPLATE_NOT_APPROVED" }, { status: 409 })

  const input = parsed.data
  let providerName = input.providerName
  if (input.providerId) {
    const { data: catalogProvider, error: providerError } = await supabase
      .from("providers")
      .select("id,name,category")
      .eq("id", input.providerId)
      .maybeSingle()
    if (providerError || !catalogProvider) return NextResponse.json({ code: "VOLLMACHT_PROVIDER_NOT_FOUND" }, { status: 400 })
    if (catalogProvider.category.trim().toLocaleLowerCase() !== input.providerCategory) {
      return NextResponse.json({ code: "VOLLMACHT_PROVIDER_CATEGORY_MISMATCH" }, { status: 400 })
    }
    providerName = catalogProvider.name
  }
  let legalText: string
  try {
    legalText = withMandatePurpose(renderLockedLegalText(template as ApprovedTemplate, { ...input, providerName }), input.mandatePurpose ?? "auskunft")
  } catch (error) {
    const code = error instanceof Error && ["template_expired", "scope_not_approved"].includes(error.message) ? error.message : "template_unavailable"
    return NextResponse.json({ code: code === "template_unavailable" ? "VOLLMACHT_TEMPLATE_UNAVAILABLE" : code.toUpperCase() }, { status: 409 })
  }

  const representative = createRepresentativeSnapshot(input.representative)
  if (!representative) return NextResponse.json({ code: "INVALID_REPRESENTATIVE" }, { status: 400 })
  const id = crypto.randomUUID()
  const documentReference = `HZN-${id.slice(0, 8).toUpperCase()}`
  const customerIdentifiers = [
    ["Kundennummer", input.customer.customerNumber],
    ["Vertragsnummer", input.customer.contractNumber],
    ["Zählernummer", input.customer.meterNumber],
    ["MaLo-ID", input.customer.maloId],
    ["Versichertennummer / Kindergeldnummer", input.customer.insuranceNumber],
    ...input.customer.additionalIdentifiers.map((identifier) => [identifier.label, identifier.value]),
  ].flatMap(([label, value]) => value ? [{ label: String(label), value: String(value) }] : [])
  const documentBytes = await createVollmachtPdf({
    title: "Vollmacht",
    isDraft: true,
    provider: providerName,
    customerName: `${input.customer.firstName} ${input.customer.lastName}`,
    customerAddress: `${input.customer.street}, ${input.customer.postalCode} ${input.customer.city}`,
    customerEmail: input.customer.email,
    birthDate: input.customer.birthDate || undefined,
    customerIdentifiers,
    representativeName: representative.name,
    representativeOrganization: representative.organization,
    representativeAddress: representative.address,
    representativeEmail: representative.email,
    representativePhone: representative.phone,
    legalText,
    documentReference,
  })
  const draftHash = sha256(documentBytes)
  const createdCase = await new CaseEngineRepository(supabase, user.id).createCase({
    title: `Vollmacht: ${providerName}`.slice(0, 200),
    module: "general",
    intent: "document_request",
    uiLocale: input.locale,
    conversationLocale: input.locale,
    institution: providerName,
  })
  if (createdCase.error || !createdCase.data) return NextResponse.json({ code: "VOLLMACHT_CASE_UNAVAILABLE" }, { status: 503 })
  const caseId = createdCase.data.id
  const storagePath = vollmachtStoragePath({ userId: user.id, caseId, documentId: id, artifact: "draft" })

  const documentRow = {
    id,
    document_reference: documentReference,
    user_id: user.id,
    case_id: caseId,
    provider_id: input.providerId,
    template_id: template.id,
    template_version: template.version,
    provider_category: input.providerCategory,
    provider_name: providerName,
    provider_contact_email: input.providerContactEmail || null,
    representative_snapshot: representative,
    customer_data: { ...input.customer, mandatePurpose: input.mandatePurpose ?? "auskunft" },
    mandate_purpose: input.mandatePurpose ?? "auskunft",
    organization_id: createdCase.data.organizationId ?? null,
    authority_scope: input.authorityScope,
    draft_sha256: draftHash,
    storage_path: storagePath,
  }
  let { error: insertError } = await serviceDb.from("vollmacht_documents").insert(documentRow)
  if (insertError && (insertError.code === "42703" || insertError.code === "PGRST204")) {
    const fallbackRow: Record<string, unknown> = { ...documentRow }
    delete fallbackRow.mandate_purpose
    delete fallbackRow.organization_id
    const fallback = await serviceDb.from("vollmacht_documents").insert(fallbackRow)
    insertError = fallback.error
  }
  if (insertError) {
    await serviceDb.from("cases").delete().eq("id", caseId).eq("owner_id", user.id)
    return NextResponse.json({ code: "VOLLMACHT_SAVE_FAILED" }, { status: 503 })
  }

  const { error: uploadError } = await supabase.storage.from("generated-documents").upload(storagePath, documentBytes, { contentType: "application/pdf", upsert: false })
  if (uploadError) {
    await serviceDb.from("vollmacht_documents").delete().eq("id", id).eq("user_id", user.id)
    await serviceDb.from("cases").delete().eq("id", caseId).eq("owner_id", user.id)
    return NextResponse.json({ code: "VOLLMACHT_PDF_STORAGE_FAILED" }, { status: 503 })
  }

  const { error: eventError } = await serviceDb.from("vollmacht_events").insert({
    document_id: id,
    user_id: user.id,
    event_type: "created",
    event_data: { templateKey: template.template_key, version: template.version, draftSha256: draftHash },
  })
  if (eventError) {
    await serviceDb.storage.from("generated-documents").remove([storagePath])
    await serviceDb.from("vollmacht_documents").delete().eq("id", id).eq("user_id", user.id)
    await serviceDb.from("cases").delete().eq("id", caseId).eq("owner_id", user.id)
    return NextResponse.json({ code: "VOLLMACHT_AUDIT_FAILED" }, { status: 503 })
  }

  await writeVollmachtCampaignEvent({ userId: user.id, event: "started", locale: input.locale, referenceId: id, attribution: campaignAttributionFromMetadata(user.user_metadata) })
  return NextResponse.json({ id, documentReference, draftSha256: draftHash, legalText, templateVersion: template.version, status: "draft" }, { status: 201 })
}
