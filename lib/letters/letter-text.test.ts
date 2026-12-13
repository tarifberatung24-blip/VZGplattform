import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/office/workflow/pdf-extraction", () => ({ extractPdfPages: async () => [] }))
vi.mock("@/lib/office/workflow/pdf-ocr", () => ({ ocrScannedPdfPages: async () => [] }))
vi.mock("@/lib/office/workflow/ocr-provider", () => ({ TesseractOcrProvider: class {} }))

import { extractLetterText } from "./letter-text"

const LETTER = "Sehr geehrte Frau Petrova, bitte reichen Sie die Unterlagen bis zum 20.12.2026 ein."
const bytes = new Uint8Array([1, 2, 3])
const ocr = (text: string) => ({ recognize: async () => ({ text, confidence: 0.9 }) })

describe("extractLetterText", () => {
  it("reads a photo with OCR", async () => {
    expect(await extractLetterText(bytes, "image/jpeg", { ocr: ocr(`  ${LETTER}\n`) })).toEqual({ status: "extracted", text: LETTER, source: "ocr" })
    expect(await extractLetterText(bytes, "image/png", { ocr: ocr(LETTER) })).toMatchObject({ status: "extracted" })
  })

  it("reports no text for a photo OCR cannot read", async () => {
    expect(await extractLetterText(bytes, "image/jpeg", { ocr: ocr("~ ~") })).toEqual({ status: "no_text" })
  })

  it("uses the PDF text layer and OCRs only the scanned pages", async () => {
    const ocrPdfPages = vi.fn(async () => [{ pageNo: 2, text: "Seite zwei aus dem Scan mit genug Text darauf.", confidence: 0.8, needsOcr: false }])
    const result = await extractLetterText(bytes, "application/pdf", {
      readPdfPages: async () => [
        { pageNo: 1, text: "Seite eins mit Text.", confidence: 1, needsOcr: false },
        { pageNo: 2, text: "", confidence: 0, needsOcr: true },
      ],
      ocrPdfPages,
    })
    expect(ocrPdfPages).toHaveBeenCalledWith(bytes, [2])
    expect(result).toEqual({ status: "extracted", text: "Seite eins mit Text. Seite zwei aus dem Scan mit genug Text darauf.", source: "ocr" })
  })

  it("does not run OCR for a PDF that has text", async () => {
    const ocrPdfPages = vi.fn(async () => [])
    const result = await extractLetterText(bytes, "application/pdf", {
      readPdfPages: async () => [{ pageNo: 1, text: LETTER, confidence: 1, needsOcr: false }],
      ocrPdfPages,
    })
    expect(ocrPdfPages).not.toHaveBeenCalled()
    expect(result).toEqual({ status: "extracted", text: LETTER, source: "pdf_text" })
  })

  it("refuses other file types", async () => {
    expect(await extractLetterText(bytes, "text/plain", { ocr: ocr(LETTER) })).toEqual({ status: "no_text" })
  })
})
