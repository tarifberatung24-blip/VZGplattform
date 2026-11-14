import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"
import { resolveGoogleProvider } from "@/lib/horizon/send/registry"
import { sha256 } from "@/lib/horizon/vollmacht/template"
import { vollmachtSendSchema } from "@/lib/horizon/vollmacht/schema"
import { checkRateLimit } from "@/lib/rate-limit"
import { campaignAttributionFromMetadata } from "@/lib/horizon/vollmacht/campaign-attribution"
import { writeVollmachtCampaignEvent } from "@/lib/horizon/vollmacht/campaign-events"

export const runtime = "nodejs"

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const rate = checkRateLimit(`vollmacht-send:${user.id}`, { limit: 5, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "RATE_LIMITED", retryAfter: rate.retryAfter }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  const parsed = vollmachtSendSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "SEND_CONFIRMATION_REQUIRED" }, { status: 400 })
  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_STORAGE_UNAVAILABLE" }, { status: 503 })

  const { data: document, error } = await supabase
    .from("vollmacht_documents")
    .select("id,user_id,status,send_status,provider_name,document_reference,document_sha256,storage_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle()
  if (error || !document) return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_FOUND" }, { status: 404 })
  if (document.status !== "signed" || !document.document_sha256 || !document.storage_path) return NextResponse.json({ code: "SIGNED_DOCUMENT_REQUIRED" }, { status: 409 })
  if (document.send_status === "sent" || document.send_status === "sending") return NextResponse.json({ code: "SEND_ALREADY_PROCESSED", status: document.send_status }, { status: 409 })

  const { data: pdf, error: pdfError } = await supabase.storage.from("vollmacht-documents").download(document.storage_path)
  if (pdfError || !pdf) return NextResponse.json({ code: "VOLLMACHT_PDF_UNAVAILABLE" }, { status: 503 })
  const bytes = new Uint8Array(await pdf.arrayBuffer())
  if (sha256(bytes) !== document.document_sha256) return NextResponse.json({ code: "DOCUMENT_HASH_MISMATCH" }, { status: 409 })
  const { error: contactError } = await supabase.from("vollmacht_provider_contacts").insert({
    user_id: user.id,
    provider_name: document.provider_name,
    contact_type: "customer_service_email",
    contact_value: parsed.data.recipientEmail,
    source_url: parsed.data.recipientSourceUrl,
    verified_at: new Date().toISOString(),
    confidence: "user_confirmed",
  })
  if (contactError) return NextResponse.json({ code: "RECIPIENT_EVIDENCE_SAVE_FAILED" }, { status: 503 })

  let provider = null
  let senderEmail: string | null = null
  try {
    provider = await resolveGoogleProvider(user.id)
    const { data: connection } = await supabase.from("user_email_connections").select("email").eq("user_id", user.id).eq("provider", "google").maybeSingle()
    senderEmail = connection?.email ?? null
  } catch {
    provider = null
  }

  const { data: claimed, error: claimError } = await serviceDb
    .from("vollmacht_documents")
    .update({ send_status: "sending", send_recipient: parsed.data.recipientEmail, send_subject: parsed.data.subject, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "signed")
    .in("send_status", ["not_sent", "failed", "blocked", "provider_unavailable"])
    .select("id")
    .maybeSingle()
  if (claimError || !claimed) return NextResponse.json({ code: "SEND_ALREADY_PROCESSED" }, { status: 409 })

  const eventId = crypto.randomUUID()
  const finishAttempt = async (status: "sent" | "failed" | "blocked" | "provider_unavailable", providerMessageId: string | null, eventData: Record<string, unknown>) => {
    const { error: recordError } = await serviceDb.rpc("complete_vollmacht_send", {
      p_document_id: id,
      p_user_id: user.id,
      p_send_status: status,
      p_recipient: parsed.data.recipientEmail,
      p_subject: parsed.data.subject,
      p_provider_message_id: providerMessageId,
      p_event_id: eventId,
      p_event_data: { provider: "google-gmail", sender: senderEmail, recipient: redactEmail(parsed.data.recipientEmail), recipientSourceUrl: parsed.data.recipientSourceUrl, contactConfidence: "user_confirmed", ...eventData },
    })
    return !recordError
  }

  if (!provider || !senderEmail) {
    const recorded = await finishAttempt("provider_unavailable", null, { reason: "customer_gmail_not_connected" })
    return NextResponse.json({ status: recorded ? "provider_unavailable" : "result_pending", code: "CUSTOMER_GMAIL_UNAVAILABLE" }, { status: recorded ? 503 : 202 })
  }

  let outcome
  try {
    outcome = await provider.send({
      to: parsed.data.recipientEmail,
      subject: parsed.data.subject,
      body: parsed.data.body,
      attachments: [{
        storagePath: document.storage_path,
        filename: `${document.document_reference}.pdf`,
        contentType: "application/pdf",
        sizeBytes: bytes.byteLength,
        sha256: document.document_sha256,
        bytes,
      }],
    })
  } catch {
    const recorded = await finishAttempt("failed", null, { reason: "provider_transport_exception" })
    return NextResponse.json({ status: recorded ? "failed" : "result_pending", code: "EMAIL_SEND_FAILED" }, { status: recorded ? 502 : 202 })
  }

  if (outcome.status === "SENT") {
    const recorded = await finishAttempt("sent", outcome.providerMessageId, { providerMessageId: outcome.providerMessageId, acceptedAt: outcome.acceptedAt })
    if (recorded) await writeVollmachtCampaignEvent({ userId: user.id, event: "sent", locale: parsed.data.locale, referenceId: id, attribution: campaignAttributionFromMetadata(user.user_metadata) })
    return NextResponse.json({ status: recorded ? "sent" : "result_pending", providerMessageId: outcome.providerMessageId, recorded }, { status: recorded ? 200 : 202 })
  }

  const finalStatus = outcome.status === "UNAVAILABLE" ? "provider_unavailable" : "failed"
  const recorded = await finishAttempt(finalStatus, null, outcome.status === "UNAVAILABLE" ? { reason: outcome.reason } : { classification: outcome.classification, detail: outcome.detail })
  return NextResponse.json({ status: recorded ? finalStatus : "result_pending", code: outcome.status === "UNAVAILABLE" ? "CUSTOMER_GMAIL_UNAVAILABLE" : "EMAIL_SEND_FAILED", recorded }, { status: recorded ? 502 : 202 })
}

function redactEmail(value: string): string {
  const [name, domain] = value.split("@")
  if (!domain) return "***"
  return `${name.slice(0, 1)}***@${domain}`
}
