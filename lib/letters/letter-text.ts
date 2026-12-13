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
  | {
      status: "extracted"
      text: string
      source: "pdf_text" | "ocr"
      /** Lowest OCR confidence (0-1) of the pages read with OCR; 1 for a pure text PDF. */
      ocrConfidence: number
      /**
       * False when a page without a text layer gave no OCR text: it may be a
       * blank back side or an unreadable page, so the original must be kept.
       */
      complete: boolean
    }
  | { status: "no_text" }
  /** More scanned pages than one OCR run reads: explaining the rest would silently drop pages. */
  | { status: "too_many_pages"; scannedPages: number }

/** Below this, OCR output is noise (a blank page, a photo of a table edge). */
const MIN_LETTER_CHARS = 40

/**
 * A page with less embedded text than this is treated as a scan: a scanned
 * letter often carries a digital stamp, header or footer, and reading only that
 * would explain the footer instead of the letter.
 */
const SCAN_TEXT_THRESHOLD = 200

/** Below this OCR confidence the explanation is shown as "check the details". */
export const LOW_OCR_CONFIDENCE = 0.6

type Deps = {
  ocr?: OcrProvider
  readPdfPages?: typeof extractPdfPages
  ocrPdfPages?: typeof ocrScannedPdfPages
}

const clean = (value: string) => value.replace(/\s+/g, " ").trim()

export async function extractLetterText(bytes: Uint8Array, mimeType: string, deps: Deps = {}): Promise<LetterTextResult> {
  if (mimeType === "image/jpeg" || mimeType === "image/png") {
    const result = await (deps.ocr ?? new TesseractOcrProvider()).recognize(bytes)
    const text = clean(result.text)
    return text.length >= MIN_LETTER_CHARS
      ? { status: "extracted", text, source: "ocr", ocrConfidence: result.confidence, complete: true }
      : { status: "no_text" }
  }

  if (mimeType !== "application/pdf") return { status: "no_text" }

  const pages = await (deps.readPdfPages ?? extractPdfPages)(bytes)
  // A page with little embedded text may be a short digital cover or a scan
  // with a digital footer; the text layer cannot tell them apart. Every such
  // page is read with OCR, and when they do not all fit in one OCR run the
  // letter is refused rather than explained without a page body.
  const scanned = pages.filter((page) => page.needsOcr || page.text.length < SCAN_TEXT_THRESHOLD).map((page) => page.pageNo)
  if (scanned.length > MAX_OCR_PAGES) return { status: "too_many_pages", scannedPages: scanned.length }

  const ocrPages = scanned.length > 0 ? await (deps.ocrPdfPages ?? ocrScannedPdfPages)(bytes, scanned) : []
  const confidences: number[] = []
  let complete = true
  const text = clean(
    pages
      .map((page) => {
        const ocr = ocrPages.find((entry) => entry.pageNo === page.pageNo)
        const ocrText = ocr ? clean(ocr.text) : ""
        if (page.needsOcr && !ocrText) complete = false
        if (!ocr) return page.text
        // OCR only adds to a page: a blank back side adds nothing, and the
        // exact embedded text (a date, an amount) is always kept beside it.
        if (ocrText.length <= page.text.length) return page.text
        confidences.push(ocr.confidence)
        return page.text ? `${page.text} ${ocrText}` : ocrText
      })
      .filter(Boolean)
      .join(" "),
  )
  if (text.length < MIN_LETTER_CHARS) return { status: "no_text" }
  return confidences.length > 0
    ? { status: "extracted", text, source: "ocr", ocrConfidence: Math.min(...confidences), complete }
    : { status: "extracted", text, source: "pdf_text", ocrConfidence: 1, complete }
}
