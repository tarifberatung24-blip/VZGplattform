import { createHash } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createFakeAdmin, createFakeState, fakeStorageFetch, streamOf, type FakeState } from "./direct-upload.fake"

/**
 * Direct transport: the server is the authorization and integrity boundary.
 * Case engine, database and storage are faked in memory; validation is real.
 */

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const CASE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const OTHER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"

const h = vi.hoisted(() => ({
  fake: null as unknown as FakeState,
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" as string | null,
  owned: true,
  admin: true,
  auditFail: null as string | null,
  attachFail: null as { error: string; code?: string } | null,
  audits: [] as { action: string; metadata: Record<string, unknown> }[],
  rate: { allowed: true, retryAfter: 0 },
  rateKeys: [] as string[],
}))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: (key: string) => {
    h.rateKeys.push(key)
    return { ...h.rate, remaining: 1 }
  },
}))

vi.mock("@/lib/horizon/case", () => ({
  createCaseEngine: async () => ({
    userId: h.userId,
    repository: h.userId
      ? {
          getMine: async (id: string) => (h.owned && id ? { data: { id }, error: null } : { data: null, error: "Case not found" }),
          attachSourceDocument: async (input: { caseId: string; path: string; mime: string; sizeBytes: number; sha256: string }) => {
            if (h.attachFail) return { data: null, error: h.attachFail.error, code: h.attachFail.code ?? null }
            const rows = h.fake.tables.source_documents
            if (rows.some((r) => r.path === input.path)) return { data: null, error: "duplicate key", code: "23505" }
            const row = { id: `doc-${rows.length + 1}`, owner_id: h.userId, case_id: input.caseId, path: input.path, mime: input.mime, size_bytes: input.sizeBytes, sha256: input.sha256 }
            rows.push(row)
            h.audits.push({ action: "document_attached", metadata: { documentId: row.id } })
            return { data: row, error: null, code: null }
          },
          appendAudit: async (_caseId: string, action: string, metadata: Record<string, unknown>) => {
            if (action === "document_intake_added" && h.auditFail) return { data: null, error: h.auditFail }
            h.audits.push({ action, metadata })
            return { data: {}, error: null }
          },
        }
      : null,
  }),
}))

vi.mock("@/lib/office/supabase/admin", () => ({
  createAdminClient: () => (h.admin ? createFakeAdmin(h.fake) : null),
}))

import { finalizeDirectUpload, inspectObjectStream, prepareDirectUpload } from "./direct-upload-service"

const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF")
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex")

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS", "1")
  Object.assign(h, {
    fake: createFakeState(), userId: OWNER, owned: true, admin: true, auditFail: null, attachFail: null,
    audits: [], rate: { allowed: true, retryAfter: 0 }, rateKeys: [],
  })
  vi.stubGlobal("fetch", vi.fn(fakeStorageFetch(h.fake)))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function prepared(bytes = PDF, mime = "application/pdf") {
  const result = await prepareDirectUpload({ caseId: CASE, fileName: "Brief vom Amt.pdf", mime, sizeBytes: bytes.length })
  if (!result.ok) throw new Error(`prepare failed: ${result.error}`)
  return result.path
}
const upload = (path: string, bytes: Uint8Array) => h.fake.objects.set(path, bytes)
const finalize = (path: unknown, kind = "pdf") => finalizeDirectUpload({ caseId: CASE, kind, path })
const pendingRow = () => h.fake.tables.pending_document_uploads[0]

describe("prepareDirectUpload", () => {
  it("is refused while the flag is off (full rollback)", async () => {
    vi.stubEnv("NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS", "")
    expect(await prepareDirectUpload({ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 9 }))
      .toEqual({ ok: false, error: "DIRECT_UPLOAD_DISABLED" })
  })

  it("records a pending upload bound to user, case, id, mime, size and expiry, then signs that path only", async () => {
    const before = Date.now()
    const path = await prepared()
    expect(path).toMatch(new RegExp(`^${OWNER}/${CASE}/[0-9a-f-]{36}-Brief_vom_Amt\\.pdf$`))
    const row = pendingRow()
    expect(row).toMatchObject({ owner_id: OWNER, case_id: CASE, path, declared_mime: "application/pdf", declared_size_bytes: PDF.length, status: "pending" })
    expect(path.split("/")[2].startsWith(`${row.id}-`)).toBe(true)
    const ttl = Date.parse(String(row.expires_at)) - before
    expect(ttl).toBeGreaterThan(119 * 60_000)
    expect(ttl).toBeLessThanOrEqual(120 * 60_000 + 1000)
    expect(h.fake.signedUploads).toEqual([{ path, options: { upsert: false } }])
  })

  it("rate-limits per user before any database or storage work", async () => {
    h.rate = { allowed: false, retryAfter: 42 }
    expect(await prepareDirectUpload({ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 9 }))
      .toEqual({ ok: false, error: "RATE_LIMITED", retryAfter: 42 })
    expect(h.rateKeys).toEqual([`horizon-direct-upload:prepare:user:${OWNER}`])
    expect(h.fake.tables.pending_document_uploads).toHaveLength(0)
    expect(h.fake.signedUploads).toHaveLength(0)
  })

  it("refuses unauthenticated users and foreign cases", async () => {
    h.owned = false
    expect((await prepareDirectUpload({ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 9 })).error).toBe("CASE_NOT_FOUND")
    h.userId = null
    expect((await prepareDirectUpload({ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 9 })).error).toBe("UNAUTHORIZED")
    expect(h.fake.tables.pending_document_uploads).toHaveLength(0)
  })

  it("rejects bad metadata without recording anything", async () => {
    expect((await prepareDirectUpload({ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 11 * 1024 * 1024 })).error).toBe("FILE_TOO_LARGE")
    expect((await prepareDirectUpload({ caseId: CASE, fileName: "a.html", mime: "text/html", sizeBytes: 9 })).error).toBe("FILE_TYPE_NOT_ALLOWED")
    expect(h.fake.tables.pending_document_uploads).toHaveLength(0)
  })

  it("reports DIRECT_UPLOAD_NOT_READY when the migration is not applied", async () => {
    h.fake.fail["pending_document_uploads.insert"] = { message: 'relation "public.pending_document_uploads" does not exist', code: "42P01" }
    expect((await prepareDirectUpload({ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 9 })).error).toBe("DIRECT_UPLOAD_NOT_READY")
  })

  it("drops the pending record when signing fails", async () => {
    h.fake.signUploadError = { message: "provider detail" }
    expect((await prepareDirectUpload({ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 9 })).error).toBe("UPLOAD_FAILED")
    expect(h.fake.tables.pending_document_uploads).toHaveLength(0)
  })
})

describe("finalizeDirectUpload", () => {
  it("verifies against the pending record, records the row, audits and marks it finalized", async () => {
    const path = await prepared()
    upload(path, PDF)
    expect(await finalize(path)).toEqual({ ok: true, error: null })
    expect(h.fake.tables.source_documents).toMatchObject([{ path, mime: "application/pdf", size_bytes: PDF.length, sha256: sha(PDF) }])
    expect(h.audits.map((a) => a.action)).toEqual(["document_attached", "document_intake_added"])
    expect(h.audits[1].metadata).toMatchObject({ transport: "direct", sha256: sha(PDF), input_type: "pdf" })
    expect(pendingRow()).toMatchObject({ status: "finalized", source_document_id: "doc-1" })
    expect(h.fake.removed).toHaveLength(0)
  })

  // MEDIUM 1: a path not issued by prepare is refused and nothing is deleted.
  it("refuses an un-issued path inside the user's own case folder and never deletes it", async () => {
    const recordedPath = `${OWNER}/${CASE}/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee-legacy.png`
    h.fake.tables.source_documents.push({ id: "doc-legacy", owner_id: OWNER, case_id: CASE, path: recordedPath })
    h.fake.objects.set(recordedPath, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    expect(await finalize(recordedPath)).toEqual({ ok: false, error: "UPLOAD_NOT_FOUND" })
    expect(h.fake.removed).toHaveLength(0)
    expect(h.fake.objects.has(recordedPath)).toBe(true)
    expect(h.fake.tables.source_documents).toHaveLength(1)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("never deletes an object that already has a documents row, even on a mismatching object", async () => {
    const path = await prepared()
    upload(path, new TextEncoder().encode("not a pdf at all, wrong bytes"))
    h.fake.tables.source_documents.push({ id: "doc-existing", owner_id: OWNER, case_id: CASE, path })
    expect(await finalize(path)).toEqual({ ok: true, error: null })
    expect(h.fake.removed).toHaveLength(0)
    expect(pendingRow()).toMatchObject({ status: "finalized", source_document_id: "doc-existing" })
  })

  it("refuses a path of another user's folder and a pending record of another case", async () => {
    const path = await prepared()
    upload(path, PDF)
    expect(await finalize(path.replace(OWNER, OTHER))).toEqual({ ok: false, error: "UPLOAD_NOT_FOUND" })
    expect(await finalizeDirectUpload({ caseId: OTHER, kind: "pdf", path })).toEqual({ ok: false, error: "UPLOAD_NOT_FOUND" })
    expect(h.fake.removed).toHaveLength(0)
  })

  it("refuses an expired pending upload and leaves it to the sweeper", async () => {
    const path = await prepared()
    upload(path, PDF)
    pendingRow().expires_at = new Date(Date.now() - 1000).toISOString()
    expect(await finalize(path)).toEqual({ ok: false, error: "UPLOAD_EXPIRED" })
    expect(h.fake.removed).toHaveLength(0)
  })

  it("keeps the record retryable when the object is not uploaded yet", async () => {
    const path = await prepared()
    expect(await finalize(path)).toEqual({ ok: false, error: "UPLOAD_NOT_FOUND" })
    expect(pendingRow().status).toBe("pending")
    upload(path, PDF)
    expect(await finalize(path)).toEqual({ ok: true, error: null })
  })

  it("uses the declared mime from the record, not the request: mislabelled bytes are removed and audited", async () => {
    const path = await prepared()
    upload(path, new TextEncoder().encode("just text, not a pdf!!!!!!!!!!!!!!!!!".slice(0, PDF.length)))
    expect(await finalize(path)).toEqual({ ok: false, error: "FILE_INVALID_SIGNATURE" })
    expect(h.fake.removed).toEqual([[path]])
    expect(pendingRow().status).toBe("rejected")
    expect(h.fake.tables.source_documents).toHaveLength(0)
    expect(h.audits).toEqual([{ action: "document_intake_rejected", metadata: { transport: "direct", reason: "FILE_INVALID_SIGNATURE", pending_upload_id: pendingRow().id } }])
  })

  it("refuses an object whose size differs from the declared size", async () => {
    const path = await prepared()
    upload(path, new Uint8Array([...PDF, 0x20]))
    expect(await finalize(path)).toEqual({ ok: false, error: "FILE_SIZE_MISMATCH" })
    expect(h.fake.removed).toEqual([[path]])
  })

  // Minor (b): failed storage removals are logged + audited and left for the sweeper.
  it("audits a failed storage removal and keeps the record pending for the sweeper", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const path = await prepared()
    upload(path, new TextEncoder().encode("x".repeat(PDF.length)))
    h.fake.removeError = { message: "storage down" }
    expect(await finalize(path)).toEqual({ ok: false, error: "FILE_INVALID_SIGNATURE" })
    expect(pendingRow().status).toBe("pending")
    expect(h.audits.map((a) => a.action)).toEqual(["document_storage_cleanup_failed", "document_intake_rejected"])
    expect(error).toHaveBeenCalledWith("[direct-upload] storage cleanup failed", expect.objectContaining({ reason: "FILE_INVALID_SIGNATURE" }))
    error.mockRestore()
  })

  // Minor (a): compensating audit after rollback of the attached row.
  it("rolls back row + object and emits a compensating document_detached when the intake audit fails", async () => {
    const path = await prepared()
    upload(path, PDF)
    h.auditFail = "audit down"
    expect(await finalize(path)).toEqual({ ok: false, error: "UPLOAD_FAILED" })
    expect(h.fake.tables.source_documents).toHaveLength(0)
    expect(h.fake.removed).toEqual([[path]])
    expect(h.audits.map((a) => a.action)).toEqual(["document_attached", "document_detached"])
    expect(h.audits[1].metadata).toMatchObject({ document_id: "doc-1", reason: "intake_audit_failed" })
    expect(pendingRow().status).toBe("rejected")
  })

  it("keeps the object when the row rollback itself fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const path = await prepared()
    upload(path, PDF)
    h.auditFail = "audit down"
    h.fake.fail["source_documents.delete"] = { message: "delete failed" }
    expect(await finalize(path)).toEqual({ ok: false, error: "UPLOAD_FAILED" })
    expect(h.fake.removed).toHaveLength(0)
    expect(pendingRow()).toMatchObject({ status: "finalized", source_document_id: "doc-1" })
    error.mockRestore()
  })

  // Minor (c): repeated finalize is idempotent.
  it("returns ok for a repeated finalize of the same upload", async () => {
    const path = await prepared()
    upload(path, PDF)
    expect(await finalize(path)).toEqual({ ok: true, error: null })
    expect(await finalize(path)).toEqual({ ok: true, error: null })
    expect(h.fake.tables.source_documents).toHaveLength(1)
    expect(h.fake.removed).toHaveLength(0)
  })

  it("treats a unique violation (23505) on insert as an idempotent success", async () => {
    const path = await prepared()
    upload(path, PDF)
    h.attachFail = { error: "duplicate key value violates unique constraint", code: "23505" }
    // A concurrent finalize recorded it between our check and our insert.
    const original = h.fake.tables.source_documents
    const fetchImpl = fakeStorageFetch(h.fake)
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      original.push({ id: "doc-concurrent", owner_id: OWNER, case_id: CASE, path })
      return fetchImpl(url)
    }))
    expect(await finalize(path)).toEqual({ ok: true, error: null })
    expect(pendingRow()).toMatchObject({ status: "finalized", source_document_id: "doc-concurrent" })
    expect(h.fake.removed).toHaveLength(0)
  })

  it("does not let two finalizes proceed at once", async () => {
    const path = await prepared()
    upload(path, PDF)
    pendingRow().status = "finalizing"
    expect(await finalize(path)).toEqual({ ok: false, error: "UPLOAD_IN_PROGRESS" })
  })

  it("removes the object when the insert fails for another reason", async () => {
    const path = await prepared()
    upload(path, PDF)
    h.attachFail = { error: "insert failed" }
    expect(await finalize(path)).toEqual({ ok: false, error: "UPLOAD_FAILED" })
    expect(h.fake.removed).toEqual([[path]])
    expect(pendingRow().status).toBe("rejected")
  })

  it("is refused while the flag is off, and reports a missing table", async () => {
    vi.stubEnv("NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS", "0")
    expect(await finalize(`${OWNER}/${CASE}/cccccccc-cccc-4ccc-8ccc-cccccccccccc-a.pdf`)).toEqual({ ok: false, error: "DIRECT_UPLOAD_DISABLED" })
    vi.stubEnv("NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS", "1")
    h.fake.fail["pending_document_uploads.select"] = { message: "Could not find the table 'public.pending_document_uploads' in the schema cache", code: "PGRST205" }
    expect(await finalize(`${OWNER}/${CASE}/cccccccc-cccc-4ccc-8ccc-cccccccccccc-a.pdf`)).toEqual({ ok: false, error: "DIRECT_UPLOAD_NOT_READY" })
  })
})

describe("inspectObjectStream", () => {
  it("hashes across chunk boundaries and keeps the first 16 bytes", async () => {
    const result = await inspectObjectStream(streamOf(PDF, 3), 1024)
    expect(result.sizeBytes).toBe(PDF.length)
    expect(result.sha256).toBe(sha(PDF))
    expect(Array.from(result.head)).toEqual(Array.from(PDF.slice(0, 16)))
    expect(result.mime).toBe("application/pdf")
  })
  it("stops reading once the limit is exceeded", async () => {
    const result = await inspectObjectStream(streamOf(new Uint8Array(100), 10), 25)
    expect(result.sizeBytes).toBe(30)
  })
})
