import { NextResponse } from "next/server"
import { PDFDocument } from "pdf-lib"
import { createClient } from "@/lib/supabase/server"
import { createVollmachtServiceDb } from "@/lib/horizon/vollmacht/service-db"
import { trustedClientIp } from "@/lib/horizon/vollmacht/ip-evidence"
import { vollmachtStoragePath } from "@/lib/horizon/vollmacht/storage-path"
import { sha256 } from "@/lib/horizon/vollmacht/template"
import { validateCaseDocumentFile } from "@/lib/horizon/intake/document"

export const runtime = "nodejs"

/**
 * Stores a printed-and-signed copy as the signed PDF. No message is sent.
 * The file is wrapped into the same signed.pdf path the center already uses.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const serviceDb = createVollmachtServiceDb()
  if (!serviceDb) return NextResponse.json({ code: "VOLLMACHT_STORAGE_UNAVAILABLE" }, { status: 503 })

  const form = await request.formData().catch(() => null)
  const file = form?.get("file")
  const signatureName = String(form?.get("signatureName") ?? "").trim().replace(/\s+/g, " ")
  if (signatureName.length < 3) return NextResponse.json({ code: "SIGNATURE_NAME_MISMATCH" }, { status: 400 })
  if (!(file instanceof File)) return NextResponse.json({ code: "FILE_EMPTY" }, { status: 400 })
  const validated = await validateCaseDocumentFile(file)
  if (!validated.ok) return NextResponse.json({ code: validated.code }, { status: 400 })

  const { data: document } = await supabase
    .from("vollmacht_documents")
    .select("id,user_id,case_id,status,customer_data")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle()
  if (!document || document.status !== "draft") return NextResponse.json({ code: "VOLLMACHT_DOCUMENT_NOT_SIGNABLE" }, { status: 409 })
  const customer = document.customer_data as { firstName?: string; lastName?: string }
  const expected = `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim().replace(/\s+/g, " ")
  if (signatureName.normalize("NFKC").toLocaleLowerCase("de-DE") !== expected.normalize("NFKC").toLocaleLowerCase("de-DE")) {
    return NextResponse.json({ code: "SIGNATURE_NAME_MISMATCH" }, { status: 400 })
  }

  const raw = new Uint8Array(await file.arrayBuffer())
  const pdf = await PDFDocument.create()
  if (validated.value.mime === "application/pdf") {
    const source = await PDFDocument.load(raw)
    const pages = await pdf.copyPages(source, source.getPageIndices())
    for (const page of pages) pdf.addPage(page)
  } else {
    const page = pdf.addPage([595.28, 841.89])
    const image = validated.value.mime === "image/png" ? await pdf.embedPng(raw) : await pdf.embedJpg(raw)
    const width = Math.min(500, image.width)
    const height = width * (image.height / image.width)
    page.drawImage(image, { x: 48, y: 800 - height, width, height })
  }
  const signedBytes = await pdf.save()
  const signedHash = sha256(signedBytes)
  const signedPath = vollmachtStoragePath({ userId: user.id, caseId: document.case_id, documentId: id, artifact: "signed" })
  const { error: uploadError } = await supabase.storage.from("generated-documents").upload(signedPath, signedBytes, { contentType: "application/pdf", upsert: false })
  if (uploadError) return NextResponse.json({ code: "VOLLMACHT_PDF_STORAGE_FAILED" }, { status: 503 })

  const eventId = crypto.randomUUID()
  const { error } = await serviceDb.rpc("record_vollmacht_wet_ink", {
    p_document_id: id,
    p_owner_id: user.id,
    p_signed_at: new Date().toISOString(),
    p_signature_name: signatureName,
    p_event_id: eventId,
    p_document_sha256: signedHash,
    p_storage_path: signedPath,
    p_signing_ip: trustedClientIp(request),
    p_user_agent: request.headers.get("user-agent") ?? "",
  })
  if (error) {
    await serviceDb.storage.from("generated-documents").remove([signedPath])
    const missing = error.code === "42883" || error.code === "PGRST202"
    return NextResponse.json({ code: missing ? "VOLLMACHT_MIGRATION_REQUIRED" : "SIGNATURE_SAVE_FAILED" }, { status: missing ? 503 : 409 })
  }
  return NextResponse.json({ status: "signed", method: "wet_ink", sha256: signedHash })
}
