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
    expect(await extractLetterText(bytes, "image/jpeg", { ocr: ocr(`  ${LETTER}\n`) })).toEqual({ status: "extracted", text: LETTER, source: "ocr", ocrConfidence: 0.9, complete: true })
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
    // Page 1 has a little embedded text only, so it is read with OCR too; the
    // longer reading wins, and OCR here returned nothing for page 1.
    expect(ocrPdfPages).toHaveBeenCalledWith(bytes, [1, 2])
    expect(result).toEqual({ status: "extracted", text: "Seite eins mit Text. Seite zwei aus dem Scan mit genug Text darauf.", source: "ocr", ocrConfidence: 0.8, complete: true })
  })

  it("does not run OCR for a PDF that has text", async () => {
    const ocrPdfPages = vi.fn(async () => [])
    const result = await extractLetterText(bytes, "application/pdf", {
      readPdfPages: async () => [{ pageNo: 1, text: LETTER.repeat(3), confidence: 1, needsOcr: false }],
      ocrPdfPages,
    })
    expect(ocrPdfPages).not.toHaveBeenCalled()
    expect(result).toEqual({ status: "extracted", text: LETTER.repeat(3), source: "pdf_text", ocrConfidence: 1, complete: true })
  })

  it("refuses other file types", async () => {
    expect(await extractLetterText(bytes, "text/plain", { ocr: ocr(LETTER) })).toEqual({ status: "no_text" })
  })

  it("reads a scan whose only embedded text is a digital footer", async () => {
    const body = "Einladung zum Termin am 15.01.2027 um 10:00 Uhr im Jobcenter, Zimmer 4. Bitte bringen Sie Ihren Ausweis mit."
    const result = await extractLetterText(bytes, "application/pdf", {
      readPdfPages: async () => [{ pageNo: 1, text: "Jobcenter Musterstadt · Seite 1 von 1 · Az. 123/45", confidence: 1, needsOcr: false }],
      ocrPdfPages: async () => [{ pageNo: 1, text: `Jobcenter Musterstadt ${body}`, confidence: 0.7, needsOcr: false }],
    })
    expect(result).toMatchObject({ status: "extracted", source: "ocr", ocrConfidence: 0.7 })
    expect(result.status === "extracted" && result.text).toContain("15.01.2027")
  })

  it("refuses a scan with more pages than one OCR run reads instead of dropping pages", async () => {
    const ocrPdfPages = vi.fn(async () => [])
    const pages = Array.from({ length: 11 }, (_, index) => ({ pageNo: index + 1, text: "", confidence: 0, needsOcr: true }))
    expect(await extractLetterText(bytes, "application/pdf", { readPdfPages: async () => pages, ocrPdfPages })).toEqual({ status: "too_many_pages", scannedPages: 11 })
    expect(ocrPdfPages).not.toHaveBeenCalled()
  })

  it("treats a blank scanned back side as adding nothing, and keeps the original for it", async () => {
    const result = await extractLetterText(bytes, "application/pdf", {
      readPdfPages: async () => [
        { pageNo: 1, text: LETTER.repeat(3), confidence: 1, needsOcr: false },
        { pageNo: 2, text: "", confidence: 0, needsOcr: true },
      ],
      ocrPdfPages: async () => [{ pageNo: 2, text: "", confidence: 0, needsOcr: true }],
    })
    expect(result).toEqual({ status: "extracted", text: LETTER.repeat(3), source: "pdf_text", ocrConfidence: 1, complete: false })
  })
  it("keeps the exact embedded text when a longer OCR reading misses it", async () => {
    const result = await extractLetterText(bytes, "application/pdf", {
      readPdfPages: async () => [{ pageNo: 1, text: "Frist: 20.12.2026, Az. 123/45", confidence: 1, needsOcr: false }],
      ocrPdfPages: async () => [{ pageNo: 1, text: "Stempel Eingang Bundesagentur für Arbeit Musterstadt Poststelle Bearbeitung", confidence: 0.8, needsOcr: false }],
    })
    expect(result.status === "extracted" && result.text).toContain("20.12.2026")
    expect(result.status === "extracted" && result.text).toContain("Poststelle")
  })

  it("reads nine scanned pages plus a short digital cover", async () => {
    const ocrPdfPages = vi.fn(async (_bytes: Uint8Array | ArrayBuffer, pageNos: number[]) =>
      pageNos.map((pageNo) => ({ pageNo, text: `Gescannte Seite ${pageNo} mit Inhalt.`, confidence: 0.9, needsOcr: false })))
    const pages = [
      { pageNo: 1, text: "Deckblatt Az. 123/45", confidence: 1, needsOcr: false },
      ...Array.from({ length: 9 }, (_, index) => ({ pageNo: index + 2, text: "", confidence: 0, needsOcr: true })),
    ]
    const result = await extractLetterText(bytes, "application/pdf", { readPdfPages: async () => pages, ocrPdfPages })
    expect(ocrPdfPages).toHaveBeenCalledWith(bytes, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(result.status === "extracted" && result.text).toContain("Deckblatt Az. 123/45")
    expect(result.status === "extracted" && result.text).toContain("Gescannte Seite 10")
  })

  it("refuses rather than reading only the footer of a scanned page past the limit", async () => {
    const ocrPdfPages = vi.fn(async () => [])
    const pages = [
      ...Array.from({ length: 10 }, (_, index) => ({ pageNo: index + 1, text: "", confidence: 0, needsOcr: true })),
      { pageNo: 11, text: "Seite 11 von 11", confidence: 1, needsOcr: false },
    ]
    expect(await extractLetterText(bytes, "application/pdf", { readPdfPages: async () => pages, ocrPdfPages })).toEqual({ status: "too_many_pages", scannedPages: 11 })
    expect(ocrPdfPages).not.toHaveBeenCalled()
  })
})
