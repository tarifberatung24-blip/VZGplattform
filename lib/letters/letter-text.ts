import "server-only"

import { extractPdfPages } from "@/lib/office/workflow/pdf-extraction"
import { ocrScannedPdfPages } from "@/lib/office/workflow/pdf-ocr"
import { TesseractOcrProvider, type OcrProvider } from "@/lib/office/workflow/ocr-provider"
import { MAX_OCR_PAGES } from "@/lib/documents/extraction-contract"

/**
 * The text of one letter for "Brief verstehen".
 *
 * Most workers photograph a letter with their phone, so a JPG/PNG or a scanned
 * PDF is the normal case, not the exception. Text-layer PDFs are read directly;
 * photos and scanned pages go through the local Tesseract OCR the case intake
 * already uses (runs on our server, no external service). Only the resulting
 * text goes to the letter explainer's configured provider, as before.
 *
 * Kept apart from `lib/documents/extraction.ts` on purpose: that helper also
 * feeds other analyses, and OCR there would widen what those send onward.
 */
export type LetterTextResult =
  | { status: "extracted"; text: string; source: "pdf_text" | "ocr" }
  | { status: "no_text" }

/** Below this, OCR output is noise (a blank page, a photo of a table edge). */
const MIN_LETTER_CHARS = 40

type Deps = {
  ocr?: OcrProvider
  readPdfPages?: typeof extractPdfPages
  ocrPdfPages?: typeof ocrScannedPdfPages
}

export async function extractLetterText(bytes: Uint8Array, mimeType: string, deps: Deps = {}): Promise<LetterTextResult> {
  const clean = (value: string) => value.replace(/\s+/g, " ").trim()

  if (mimeType === "image/jpeg" || mimeType === "image/png") {
    const result = await (deps.ocr ?? new TesseractOcrProvider()).recognize(bytes)
    const text = clean(result.text)
    return text.length >= MIN_LETTER_CHARS ? { status: "extracted", text, source: "ocr" } : { status: "no_text" }
  }

  if (mimeType !== "application/pdf") return { status: "no_text" }

  const pages = await (deps.readPdfPages ?? extractPdfPages)(bytes)
  const scanned = pages.filter((page) => page.needsOcr).map((page) => page.pageNo).slice(0, MAX_OCR_PAGES)
  const ocrPages = scanned.length > 0 ? await (deps.ocrPdfPages ?? ocrScannedPdfPages)(bytes, scanned) : []
  const text = clean(
    pages
      .map((page) => (page.needsOcr ? ocrPages.find((entry) => entry.pageNo === page.pageNo)?.text ?? "" : page.text))
      .filter(Boolean)
      .join(" "),
  )
  if (text.length < MIN_LETTER_CHARS) return { status: "no_text" }
  return { status: "extracted", text, source: scanned.length > 0 ? "ocr" : "pdf_text" }
}
