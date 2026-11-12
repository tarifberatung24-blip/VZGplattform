import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Direct transport: the server is still the authorization and integrity
 * boundary. Case engine, storage and fetch are mocked; validation is real.
 */

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const CASE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const DOC = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const PATH = `${OWNER}/${CASE}/${DOC}-brief.pdf`

const state = vi.hoisted(() => ({
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" as string | null,
  owned: true,
  admin: true,
  signUploadError: null as null | { message: string },
  signReadError: null as null | { message: string },
  objectBytes: new Uint8Array() as Uint8Array,
  insertError: null as string | null,
  auditError: null as string | null,
  signedUploadPaths: [] as { path: string; options: unknown }[],
  removed: [] as string[][],
  attached: [] as Record<string, unknown>[],
  audits: [] as { action: string; metadata: Record<string, unknown> }[],
  deletedRows: [] as string[],
}))

vi.mock("server-only", () => ({}))

vi.mock("@/lib/horizon/case", () => ({
  createCaseEngine: async () => ({
    userId: state.userId,
    repository: state.userId
      ? {
          getMine: async (id: string) =>
            state.owned && id ? { data: { id }, error: null } : { data: null, error: "Case not found" },
          attachSourceDocument: async (input: Record<string, unknown>) => {
            state.attached.push(input)
            if (state.insertError) return { data: null, error: state.insertError }
            return { data: { id: "doc-row-1", sha256: input.sha256 }, error: null }
          },
          appendAudit: async (_caseId: string, action: string, metadata: Record<string, unknown>) => {
            state.audits.push({ action, metadata })
            if (action === "document_intake_added" && state.auditError) return { data: null, error: state.auditError }
            return { data: {}, error: null }
          },
        }
      : null,
  }),
}))

vi.mock("@/lib/office/supabase/admin", () => ({
  createAdminClient: () =>
    state.admin
      ? {
          storage: {
            from: () => ({
              createSignedUploadUrl: async (path: string, options: unknown) => {
                state.signedUploadPaths.push({ path, options })
                if (state.signUploadError) return { data: null, error: state.signUploadError }
                return { data: { path, token: "tok", signedUrl: `https://x.supabase.co/upload/${path}?token=tok` }, error: null }
              },
              createSignedUrl: async (path: string) =>
                state.signReadError
                  ? { data: null, error: state.signReadError }
                  : { data: { signedUrl: `https://x.supabase.co/read/${path}` }, error: null },
              remove: async (paths: string[]) => {
                state.removed.push(paths)
                return { data: [], error: null }
              },
            }),
          },
          from: () => ({
            delete: () => ({
              eq: (_c: string, id: string) => ({
                eq: async () => {
                  state.deletedRows.push(id)
                  return { error: null }
                },
              }),
            }),
          }),
        }
      : null,
}))

import { finalizeDirectUpload, inspectObjectStream, prepareDirectUpload } from "./direct-upload-service"

const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF")

function streamOf(bytes: Uint8Array, chunk = 4): ReadableStream<Uint8Array> {
  let offset = 0
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close()
      controller.enqueue(bytes.slice(offset, offset + chunk))
      offset += chunk
    },
  })
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS", "1")
  Object.assign(state, {
    userId: OWNER, owned: true, admin: true, signUploadError: null, signReadError: null,
    objectBytes: PDF_BYTES, insertError: null, auditError: null,
    signedUploadPaths: [], removed: [], attached: [], audits: [], deletedRows: [],
  })
  vi.stubGlobal("fetch", vi.fn(async () => new Response(streamOf(state.objectBytes), { status: 200 })))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const prepareInput = { caseId: CASE, fileName: "Brief vom Amt.pdf", mime: "application/pdf", sizeBytes: 2048 }

describe("prepareDirectUpload", () => {
  it("is refused while the flag is off (full rollback)", async () => {
    vi.stubEnv("NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS", "")
    expect(await prepareDirectUpload(prepareInput)).toEqual({ ok: false, error: "DIRECT_UPLOAD_DISABLED" })
    expect(state.signedUploadPaths).toHaveLength(0)
  })

  it("issues a signed URL for a server-built owner/case path, never upsert", async () => {
    const result = await prepareDirectUpload(prepareInput)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.path).toMatch(new RegExp(`^${OWNER}/${CASE}/[0-9a-f-]{36}-Brief_vom_Amt\\.pdf$`))
    expect(result.token).toBe("tok")
    expect(state.signedUploadPaths).toEqual([{ path: result.path, options: { upsert: false } }])
  })

  it("requires a signed-in user", async () => {
    state.userId = null
    expect(await prepareDirectUpload(prepareInput)).toEqual({ ok: false, error: "UNAUTHORIZED" })
  })

  it("refuses a case the user does not own before touching storage", async () => {
    state.owned = false
    expect(await prepareDirectUpload(prepareInput)).toEqual({ ok: false, error: "CASE_NOT_FOUND" })
    expect(state.signedUploadPaths).toHaveLength(0)
  })

  it("rejects bad metadata without issuing a URL", async () => {
    expect(await prepareDirectUpload({ ...prepareInput, sizeBytes: 11 * 1024 * 1024 })).toEqual({ ok: false, error: "FILE_TOO_LARGE" })
    expect(await prepareDirectUpload({ ...prepareInput, mime: "text/html" })).toEqual({ ok: false, error: "FILE_TYPE_NOT_ALLOWED" })
    expect(state.signedUploadPaths).toHaveLength(0)
  })

  it("reports missing storage configuration and signing failure with stable codes", async () => {
    state.admin = false
    expect(await prepareDirectUpload(prepareInput)).toEqual({ ok: false, error: "STORAGE_NOT_CONFIGURED" })
    state.admin = true
    state.signUploadError = { message: "provider detail" }
    expect(await prepareDirectUpload(prepareInput)).toEqual({ ok: false, error: "UPLOAD_FAILED" })
  })
})

const finalizeInput = { caseId: CASE, kind: "pdf", path: PATH, mime: "application/pdf" }

describe("finalizeDirectUpload", () => {
  it("verifies the stored bytes, records the row with a real sha256 and audits it", async () => {
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: true, error: null })
    const { createHash } = await import("node:crypto")
    const sha = createHash("sha256").update(PDF_BYTES).digest("hex")
    expect(state.attached).toEqual([{ caseId: CASE, path: PATH, mime: "application/pdf", sizeBytes: PDF_BYTES.length, sha256: sha }])
    expect(state.audits).toEqual([{
      action: "document_intake_added",
      metadata: { document_id: "doc-row-1", input_type: "pdf", mime: "application/pdf", size_bytes: PDF_BYTES.length, sha256: sha, transport: "direct" },
    }])
    expect(state.removed).toHaveLength(0)
  })

  it("refuses a path outside the user's case folder without reading storage", async () => {
    const other = `cccccccc-cccc-4ccc-8ccc-cccccccccccc/${CASE}/${DOC}-brief.pdf`
    expect(await finalizeDirectUpload({ ...finalizeInput, path: other })).toEqual({ ok: false, error: "UPLOAD_NOT_FOUND" })
    expect(fetch).not.toHaveBeenCalled()
    expect(state.removed).toHaveLength(0)
  })

  it("refuses a case the user does not own", async () => {
    state.owned = false
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "CASE_NOT_FOUND" })
    expect(state.attached).toHaveLength(0)
  })

  it("reports a missing object", async () => {
    state.signReadError = { message: "Object not found" }
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "UPLOAD_NOT_FOUND" })
    expect(state.attached).toHaveLength(0)
  })

  it("removes and audits a mislabelled object (text uploaded as PDF)", async () => {
    state.objectBytes = new TextEncoder().encode("just text, not a pdf")
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "FILE_INVALID_SIGNATURE" })
    expect(state.removed).toEqual([[PATH]])
    expect(state.attached).toHaveLength(0)
    expect(state.audits).toEqual([{ action: "document_intake_rejected", metadata: { transport: "direct", reason: "FILE_INVALID_SIGNATURE" } }])
  })

  it("removes an object larger than the limit", async () => {
    const big = new Uint8Array(10 * 1024 * 1024 + 10)
    big.set(new TextEncoder().encode("%PDF-"))
    state.objectBytes = big
    vi.stubGlobal("fetch", vi.fn(async () => new Response(streamOf(big, 1024 * 1024), { status: 200 })))
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "FILE_TOO_LARGE" })
    expect(state.removed).toEqual([[PATH]])
  })

  it("cleans up object and row when the audit write fails", async () => {
    state.auditError = "audit down"
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "UPLOAD_FAILED" })
    expect(state.removed).toEqual([[PATH]])
    expect(state.deletedRows).toEqual(["doc-row-1"])
  })

  it("removes the object when the row insert fails, but not on a duplicate finalize", async () => {
    state.insertError = "insert failed"
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "UPLOAD_FAILED" })
    expect(state.removed).toEqual([[PATH]])
    state.removed = []
    state.insertError = 'duplicate key value violates unique constraint "source_documents_path_key"'
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "UPLOAD_FAILED" })
    expect(state.removed).toEqual([])
  })

  it("is refused while the flag is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS", "0")
    expect(await finalizeDirectUpload(finalizeInput)).toEqual({ ok: false, error: "DIRECT_UPLOAD_DISABLED" })
  })
})

describe("inspectObjectStream", () => {
  it("hashes across chunk boundaries and keeps the first 16 bytes", async () => {
    const { createHash } = await import("node:crypto")
    const result = await inspectObjectStream(streamOf(PDF_BYTES, 3), 1024)
    expect(result.sizeBytes).toBe(PDF_BYTES.length)
    expect(result.sha256).toBe(createHash("sha256").update(PDF_BYTES).digest("hex"))
    expect(Array.from(result.head)).toEqual(Array.from(PDF_BYTES.slice(0, 16)))
    expect(result.mime).toBe("application/pdf")
  })
  it("stops reading once the limit is exceeded", async () => {
    const result = await inspectObjectStream(streamOf(new Uint8Array(100), 10), 25)
    expect(result.sizeBytes).toBe(30)
  })
})
