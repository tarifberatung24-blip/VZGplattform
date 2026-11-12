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
    const response = await post(JSON.stringify({ path: "p", kind: "pdf", mime: "application/pdf" }))
    expect(response.status).toBe(201)
    expect(state.calls).toEqual([{ caseId: CASE, path: "p", kind: "pdf", mime: "application/pdf" }])
  })

  it("tolerates a non-JSON body and lets the service refuse it", async () => {
    state.result = { ok: false, error: "UPLOAD_NOT_FOUND" }
    const response = await post("not json")
    expect(response.status).toBe(404)
    expect(state.calls).toEqual([{ caseId: CASE, path: undefined, kind: undefined, mime: undefined }])
  })

  it("maps a signature mismatch to 400", async () => {
    state.result = { ok: false, error: "FILE_INVALID_SIGNATURE" }
    expect((await post("{}")).status).toBe(400)
  })
})
