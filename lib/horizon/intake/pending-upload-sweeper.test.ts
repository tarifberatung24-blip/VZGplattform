import { beforeEach, describe, expect, it, vi } from "vitest"
import { createFakeAdmin, createFakeState, type FakeState } from "./direct-upload.fake"

vi.mock("server-only", () => ({}))

import { FINALIZING_GRACE_MS, PENDING_UPLOAD_RECORD_RETENTION_MS, sweepExpiredPendingUploads } from "./pending-upload-sweeper"

const NOW = new Date("2026-11-12T12:00:00.000Z")
const past = (ms: number) => new Date(NOW.getTime() - ms).toISOString()
const future = (ms: number) => new Date(NOW.getTime() + ms).toISOString()
const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"

let fake: FakeState
const admin = () => createFakeAdmin(fake) as unknown as Parameters<typeof sweepExpiredPendingUploads>[0]

function pending(id: string, status: string, expiresAt: string, updatedAt = past(0)) {
  const path = `${OWNER}/case/${id}-a.pdf`
  fake.tables.pending_document_uploads.push({ id, owner_id: OWNER, path, status, expires_at: expiresAt, updated_at: updatedAt })
  fake.objects.set(path, new Uint8Array([1]))
  return path
}
const row = (id: string) => fake.tables.pending_document_uploads.find((r) => r.id === id)

beforeEach(() => {
  fake = createFakeState()
})

describe("sweepExpiredPendingUploads", () => {
  it("removes objects of expired, never-finalized uploads and marks them expired", async () => {
    const a = pending("p1", "pending", past(1000))
    const b = pending("p2", "finalizing", past(1000), past(FINALIZING_GRACE_MS + 1000))
    const result = await sweepExpiredPendingUploads(admin(), { now: NOW })
    expect(result).toEqual({ scanned: 2, skipped: 0, expired: 2, repaired: 0, failed: 0, purgedRecords: 0 })
    expect(fake.objects.has(a)).toBe(false)
    expect(fake.objects.has(b)).toBe(false)
    expect(row("p1")?.status).toBe("expired")
  })

  it("leaves uploads that have not expired yet", async () => {
    const path = pending("p1", "pending", future(60_000))
    expect((await sweepExpiredPendingUploads(admin(), { now: NOW })).scanned).toBe(0)
    expect(fake.objects.has(path)).toBe(true)
  })

  it("never deletes an object that has a documents row; repairs the record instead", async () => {
    const path = pending("p1", "finalizing", past(1000), past(FINALIZING_GRACE_MS + 1000))
    fake.tables.source_documents.push({ id: "doc-1", owner_id: OWNER, path })
    const result = await sweepExpiredPendingUploads(admin(), { now: NOW })
    expect(result).toMatchObject({ repaired: 1, expired: 0 })
    expect(fake.removed).toHaveLength(0)
    expect(fake.objects.has(path)).toBe(true)
    expect(row("p1")).toMatchObject({ status: "finalized", source_document_id: "doc-1" })
  })

  it("leaves an expired `finalizing` record alone while its claim is recent (finalize in flight)", async () => {
    const path = pending("p1", "finalizing", past(1000), past(FINALIZING_GRACE_MS - 60_000))
    const result = await sweepExpiredPendingUploads(admin(), { now: NOW })
    expect(result).toMatchObject({ scanned: 0, expired: 0 })
    expect(fake.removed).toHaveLength(0)
    expect(fake.objects.has(path)).toBe(true)
    expect(row("p1")?.status).toBe("finalizing")
  })

  it("does not delete when a finalize claims the record between selection and deletion", async () => {
    const path = pending("p1", "pending", past(1000))
    const base = createFakeAdmin(fake)
    // Simulate finalize claiming right after the sweeper read source_documents.
    const racing = {
      ...base,
      from: (table: string) => {
        if (table === "source_documents") {
          const r = row("p1")
          if (r) Object.assign(r, { status: "finalizing", updated_at: NOW.toISOString() })
        }
        return base.from(table)
      },
    } as unknown as Parameters<typeof sweepExpiredPendingUploads>[0]
    const result = await sweepExpiredPendingUploads(racing, { now: NOW })
    expect(result).toMatchObject({ scanned: 1, skipped: 1, expired: 0 })
    expect(fake.removed).toHaveLength(0)
    expect(fake.objects.has(path)).toBe(true)
    expect(row("p1")?.status).toBe("finalizing")
  })

  it("counts a failed removal, keeps the record for the next run", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)
    pending("p1", "pending", past(1000))
    fake.removeError = { message: "storage down" }
    const result = await sweepExpiredPendingUploads(admin(), { now: NOW })
    expect(result).toMatchObject({ failed: 1, expired: 0 })
    expect(row("p1")?.status).toBe("pending")
    error.mockRestore()
  })

  it("purges terminal records past the retention window only", async () => {
    pending("old", "expired", past(PENDING_UPLOAD_RECORD_RETENTION_MS + 10_000), past(PENDING_UPLOAD_RECORD_RETENTION_MS + 1000))
    pending("recent", "finalized", past(10_000), past(1000))
    pending("live", "pending", future(60_000), past(PENDING_UPLOAD_RECORD_RETENTION_MS + 1000))
    const result = await sweepExpiredPendingUploads(admin(), { now: NOW })
    expect(result.purgedRecords).toBe(1)
    expect(fake.tables.pending_document_uploads.map((r) => r.id).sort()).toEqual(["live", "recent"])
  })

  it("respects the batch limit", async () => {
    for (let i = 0; i < 5; i += 1) pending(`p${i}`, "pending", past(1000 + i))
    expect((await sweepExpiredPendingUploads(admin(), { now: NOW, limit: 2 })).scanned).toBe(2)
  })

  it("throws a stable error when the table is unavailable", async () => {
    fake.fail["pending_document_uploads.select"] = { message: "missing", code: "42P01" }
    await expect(sweepExpiredPendingUploads(admin(), { now: NOW })).rejects.toThrow("PENDING_UPLOADS_UNAVAILABLE")
  })
})
