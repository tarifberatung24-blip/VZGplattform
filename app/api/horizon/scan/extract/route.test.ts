import { beforeEach, describe, expect, it, vi } from "vitest"

const getUser = vi.fn()
const recognize = vi.fn()

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser } }),
}))
vi.mock("@/lib/office/workflow/ocr-provider", () => ({
  TesseractOcrProvider: class {
    recognize = recognize
  },
}))
vi.mock("@/lib/office/workflow/pdf-extraction", () => ({ extractPdfPages: vi.fn() }))
vi.mock("@/lib/office/workflow/pdf-ocr", () => ({ ocrScannedPdfPages: vi.fn() }))

import { POST } from "./route"

function request(file: File | null, ip = crypto.randomUUID()) {
  const form = new FormData()
  if (file) form.append("file", file)
  return new Request("http://localhost/api/horizon/scan/extract", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: form,
  })
}

// A minimal but real JPEG signature (SOI + APP0), so the byte check passes.
const jpegBytes = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])
const jpeg = () => new File([jpegBytes()], "scan.jpg", { type: "image/jpeg" })

describe("scan extract endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getUser.mockResolvedValue({ data: { user: { id: crypto.randomUUID() } } })
    recognize.mockResolvedValue({ text: "Kundennummer: 123456", confidence: 0.9 })
  })

  it("rejects anonymous callers", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const response = await POST(request(jpeg()))
    expect(response.status).toBe(401)
    expect(recognize).not.toHaveBeenCalled()
  })

  it("rejects a missing or empty file", async () => {
    expect((await POST(request(null))).status).toBe(400)
    expect((await POST(request(new File([], "empty.jpg", { type: "image/jpeg" })))).status).toBe(400)
  })

  it("rejects a disallowed file type before running OCR", async () => {
    const response = await POST(request(new File([new Uint8Array(8)], "x.txt", { type: "text/plain" })))
    expect(response.status).toBe(415)
    expect(recognize).not.toHaveBeenCalled()
  })

  it("rejects a file whose bytes do not match an allowed type", async () => {
    // Claims to be a JPEG but is not: the signature check must win.
    const response = await POST(request(new File([new Uint8Array(32)], "fake.jpg", { type: "image/jpeg" })))
    expect(response.status).toBe(415)
    expect(recognize).not.toHaveBeenCalled()
  })

  it("returns extracted fields for an allowed image", async () => {
    const response = await POST(request(jpeg()))
    expect(response.status).toBe(200)
    const body = (await response.json()) as { fields: { key: string; value: string | null }[] }
    const customerNumber = body.fields.find((field) => field.key === "customerNumber")
    expect(customerNumber?.value).toBe("123456")
  })

  it("rate-limits one account", async () => {
    const ip = crypto.randomUUID()
    let last = 0
    for (let i = 0; i < 21; i += 1) last = (await POST(request(jpeg(), ip))).status
    expect(last).toBe(429)
  })
})
