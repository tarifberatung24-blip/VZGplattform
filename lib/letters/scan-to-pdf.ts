import type { ScanPage } from "@/lib/scanner/session"
import { dataUrlToBlob } from "@/lib/scanner/data-url"

/**
 * Turns the camera scanner's pages into one PDF, so a letter of several pages
 * is explained as one letter. Each page keeps its pixel size (the server's OCR
 * renders at 1.5x, so no detail is lost) and its quarter-turn rotation. Runs in
 * the browser; pdf-lib is loaded only when a scan is sent.
 */
export async function scanPagesToPdf(pages: ScanPage[], fileName: string): Promise<File> {
  const { PDFDocument, degrees } = await import("pdf-lib")
  const pdf = await PDFDocument.create()
  for (const page of pages) {
    // Decoded locally: the CSP blocks fetch() of a data: URL. A blob: URL
    // (a restored page) is fetched; connect-src does not cover data: only.
    const blob = dataUrlToBlob(page.dataUrl) ?? (await (await fetch(page.dataUrl)).blob())
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const image = blob.type === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)
    const pdfPage = pdf.addPage([image.width, image.height])
    pdfPage.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
    const turns = ((page.rotation % 4) + 4) % 4
    if (turns) pdfPage.setRotation(degrees(turns * 90))
  }
  const bytes = await pdf.save()
  return new File([bytes as BlobPart], fileName, { type: "application/pdf" })
}
