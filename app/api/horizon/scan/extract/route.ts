import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { detectDocumentType } from "@/lib/documents/validation"
import { TesseractOcrProvider } from "@/lib/office/workflow/ocr-provider"
import { extractPdfPages } from "@/lib/office/workflow/pdf-extraction"
import { ocrScannedPdfPages } from "@/lib/office/workflow/pdf-ocr"
import { MAX_OCR_PAGES } from "@/lib/documents/extraction-contract"
import { CASE_DOCUMENT_MAX_BYTES } from "@/lib/horizon/intake/document"
import { extractFields, type OcrPage } from "@/lib/scanner/field-extraction"

export const runtime = "nodejs"

/**
 * Reads a scanned document and returns structured fields with evidence.
 *
 * Reuses HORIZON's existing OCR stack (Tesseract.js deu+eng through
 * `TesseractOcrProvider`, plus the pdf.js text layer) — no second OCR engine is
 * introduced. Unlike `extractCaseDocument` this needs no case: it only needs an
 * authenticated user, and it persists nothing. The bytes live for the duration
 * of the request and are dropped; no raw image and no extracted value is stored.
 *
 * The body is sent as `multipart/form-data` with a single `file` part, so a
 * mobile capture can post a Blob directly without base64 inflation.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  // OCR is CPU-heavy; cap it per user so one account cannot exhaust the worker.
  const rate = checkRateLimit(`scan-extract:${user.id}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json(
      { code: "SCAN_RATE_LIMITED" },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(rate.retryAfter) } },
    )
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ code: "SCAN_BODY_INVALID" }, { status: 400 })
  }
  const file = form.get("file")
  if (!(file instanceof File)) return NextResponse.json({ code: "SCAN_FILE_MISSING" }, { status: 400 })
  if (file.size === 0) return NextResponse.json({ code: "SCAN_FILE_EMPTY" }, { status: 400 })
  if (file.size > CASE_DOCUMENT_MAX_BYTES) return NextResponse.json({ code: "SCAN_FILE_TOO_LARGE" }, { status: 413 })

  const bytes = new Uint8Array(await file.arrayBuffer())
  // Trust the bytes, not the client-supplied type: a mislabelled file must not
  // reach an OCR path that assumes a real image or PDF.
  const detected = detectDocumentType(bytes)
  if (!detected) return NextResponse.json({ code: "SCAN_FILE_TYPE_NOT_ALLOWED" }, { status: 415 })

  let pages: OcrPage[]
  try {
    if (detected === "application/pdf") {
      const textPages = await extractPdfPages(bytes)
      const scanned = textPages.filter((page) => page.needsOcr).map((page) => page.pageNo)
      const ocrPages = scanned.length ? await ocrScannedPdfPages(bytes, scanned.slice(0, MAX_OCR_PAGES)) : []
      const ocrByPage = new Map(ocrPages.map((page) => [page.pageNo, page]))
      pages = textPages.map((page) => {
        const ocr = ocrByPage.get(page.pageNo)
        return { pageNo: page.pageNo, text: ocr ? ocr.text : page.text, confidence: ocr ? ocr.confidence : page.confidence }
      })
    } else {
      const result = await new TesseractOcrProvider().recognize(bytes)
      pages = [{ pageNo: 1, text: result.text, confidence: result.confidence }]
    }
  } catch {
    return NextResponse.json({ code: "SCAN_OCR_FAILED" }, { status: 502 })
  }

  const fields = extractFields(pages)
  return NextResponse.json({
    ok: true,
    pages: pages.map((page) => ({ pageNo: page.pageNo, confidence: page.confidence, hasText: page.text.trim().length > 0 })),
    fields,
  })
}
