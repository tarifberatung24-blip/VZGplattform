import { describe, expect, it, vi } from "vitest"
import { uploadCaseDocumentDirect } from "./direct-upload-client"

const CASE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const file = new File(["%PDF-1.7"], "brief.pdf", { type: "application/pdf" })

function fakeFetch(responses: Record<string, unknown>) {
  return vi.fn(async (url: string | URL | Request) => {
    const key = String(url).split("/").pop() as string
    return new Response(JSON.stringify(responses[key] ?? null), { status: 200 })
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>
}

describe("uploadCaseDocumentDirect", () => {
  it("prepares, uploads to the signed URL and finalizes", async () => {
    const fetchImpl = fakeFetch({
      "upload-url": { ok: true, error: null, path: "u/c/d-brief.pdf", token: "tok", signedUrl: "https://x" },
      finalize: { ok: true, error: null },
    })
    const upload = vi.fn(async () => ({ error: null }))
    const result = await uploadCaseDocumentDirect({ caseId: CASE, kind: "pdf", file, upload, fetchImpl })
    expect(result).toEqual({ error: null, ok: true })
    expect(upload).toHaveBeenCalledWith({ path: "u/c/d-brief.pdf", token: "tok", file, contentType: "application/pdf" })
    const calls = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls
    expect(calls[0][0]).toBe(`/api/horizon/cases/${CASE}/documents/upload-url`)
    expect(JSON.parse(calls[0][1].body)).toEqual({ fileName: "brief.pdf", mime: "application/pdf", sizeBytes: file.size })
    expect(JSON.parse(calls[1][1].body)).toEqual({ path: "u/c/d-brief.pdf", kind: "pdf" })
  })

  it("falls back to the legacy route when the server has it disabled", async () => {
    const upload = vi.fn()
    const result = await uploadCaseDocumentDirect({
      caseId: CASE, kind: "pdf", file, upload,
      fetchImpl: fakeFetch({ "upload-url": { ok: false, error: "DIRECT_UPLOAD_DISABLED" } }),
    })
    expect(result).toBe("fallback")
    expect(upload).not.toHaveBeenCalled()
  })

  it("falls back to the legacy route when the pending-uploads migration is not applied", async () => {
    const upload = vi.fn()
    const result = await uploadCaseDocumentDirect({
      caseId: CASE, kind: "pdf", file, upload,
      fetchImpl: fakeFetch({ "upload-url": { ok: false, error: "DIRECT_UPLOAD_NOT_READY" } }),
    })
    expect(result).toBe("fallback")
    expect(upload).not.toHaveBeenCalled()
  })

  it("maps RATE_LIMITED to UPLOAD_FAILED without uploading", async () => {
    const upload = vi.fn()
    expect(await uploadCaseDocumentDirect({
      caseId: CASE, kind: "pdf", file, upload,
      fetchImpl: fakeFetch({ "upload-url": { ok: false, error: "RATE_LIMITED", retryAfter: 30 } }),
    })).toEqual({ error: "UPLOAD_FAILED", ok: false })
    expect(upload).not.toHaveBeenCalled()
  })

  it("surfaces validation codes from prepare and finalize", async () => {
    const upload = vi.fn(async () => ({ error: null }))
    expect(await uploadCaseDocumentDirect({
      caseId: CASE, kind: "pdf", file, upload,
      fetchImpl: fakeFetch({ "upload-url": { ok: false, error: "FILE_TOO_LARGE" } }),
    })).toEqual({ error: "FILE_TOO_LARGE", ok: false })
    expect(await uploadCaseDocumentDirect({
      caseId: CASE, kind: "pdf", file, upload,
      fetchImpl: fakeFetch({
        "upload-url": { ok: true, error: null, path: "p", token: "t" },
        finalize: { ok: false, error: "FILE_INVALID_SIGNATURE" },
      }),
    })).toEqual({ error: "FILE_INVALID_SIGNATURE", ok: false })
  })

  it("maps storage and unknown failures to UPLOAD_FAILED", async () => {
    const prepared = { "upload-url": { ok: true, error: null, path: "p", token: "t" } }
    expect(await uploadCaseDocumentDirect({
      caseId: CASE, kind: "pdf", file, upload: async () => ({ error: new Error("net") }), fetchImpl: fakeFetch(prepared),
    })).toEqual({ error: "UPLOAD_FAILED", ok: false })
    expect(await uploadCaseDocumentDirect({
      caseId: CASE, kind: "pdf", file, upload: async () => ({ error: null }),
      fetchImpl: fakeFetch({ ...prepared, finalize: { ok: false, error: "UPLOAD_NOT_FOUND" } }),
    })).toEqual({ error: "UPLOAD_FAILED", ok: false })
  })
})
