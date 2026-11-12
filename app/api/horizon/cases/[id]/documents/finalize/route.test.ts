import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ result: {} as Record<string, unknown>, calls: [] as unknown[] }))

vi.mock("@/lib/horizon/intake/direct-upload-service", () => ({
  finalizeDirectUpload: async (input: unknown) => {
    state.calls.push(input)
    return state.result
  },
}))

import { POST } from "./route"

const CASE = "11111111-1111-1111-1111-111111111111"
const post = (body: string) =>
  POST(
    new Request(`http://localhost/api/horizon/cases/${CASE}/documents/finalize`, { method: "POST", body }),
    { params: Promise.resolve({ id: CASE }) },
  )

describe("POST /api/horizon/cases/[id]/documents/finalize", () => {
  beforeEach(() => {
    state.calls = []
  })

  it("returns 201 once the object is verified and recorded", async () => {
    state.result = { ok: true, error: null }
    const response = await post(JSON.stringify({ path: "p", kind: "pdf", mime: "image/png" }))
    expect(response.status).toBe(201)
    // A client-supplied mime is ignored: the pending record is authoritative.
    expect(state.calls).toEqual([{ caseId: CASE, path: "p", kind: "pdf" }])
  })

  it("tolerates a non-JSON body and lets the service refuse it", async () => {
    state.result = { ok: false, error: "UPLOAD_NOT_FOUND" }
    const response = await post("not json")
    expect(response.status).toBe(404)
    expect(state.calls).toEqual([{ caseId: CASE, path: undefined, kind: undefined }])
  })

  it.each([
    ["UPLOAD_EXPIRED", 410],
    ["UPLOAD_IN_PROGRESS", 409],
    ["DIRECT_UPLOAD_NOT_READY", 503],
    ["FILE_SIZE_MISMATCH", 400],
  ])("maps %s to %i", async (error, status) => {
    state.result = { ok: false, error }
    expect((await post("{}")).status).toBe(status)
  })

  it("maps a signature mismatch to 400", async () => {
    state.result = { ok: false, error: "FILE_INVALID_SIGNATURE" }
    expect((await post("{}")).status).toBe(400)
  })
})
