import { describe, expect, it } from "vitest"
import { PDFDocument } from "pdf-lib"

import { scanPagesToPdf } from "./scan-to-pdf"

// A 1x1 PNG, enough for pdf-lib to embed.
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

describe("scanPagesToPdf", () => {
  it("puts every scanned page into one PDF and keeps its rotation", async () => {
    const file = await scanPagesToPdf(
      [
        { id: "a", dataUrl: PNG, rotation: 0 },
        { id: "b", dataUrl: PNG, rotation: 1 },
      ],
      "scan-2026-12-13.pdf",
    )
    expect(file.type).toBe("application/pdf")
    expect(file.name).toBe("scan-2026-12-13.pdf")
    const pdf = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()))
    expect(pdf.getPageCount()).toBe(2)
    expect(pdf.getPage(0).getRotation().angle).toBe(0)
    expect(pdf.getPage(1).getRotation().angle).toBe(90)
  })
})
