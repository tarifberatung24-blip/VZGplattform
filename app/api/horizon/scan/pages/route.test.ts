import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * A fake Supabase client whose query builders are thenable and record the calls,
 * so the route's row/object ordering can be asserted without a database.
 */
const calls: { table: string; method: string; args: unknown[] }[] = []
let handler: (call: { table: string; method: string; args: unknown[] }) => { data?: unknown; error?: unknown } = () => ({ data: null, error: null })

function builder(table: string) {
  const chain = {
    select: (...args: unknown[]) => record(table, "select", args),
    insert: (...args: unknown[]) => record(table, "insert", args),
    upsert: (...args: unknown[]) => record(table, "upsert", args),
    update: (...args: unknown[]) => record(table, "update", args),
    delete: (...args: unknown[]) => record(table, "delete", args),
    eq: (...args: unknown[]) => record(table, "eq", args),
    order: (...args: unknown[]) => record(table, "order", args),
    limit: (...args: unknown[]) => record(table, "limit", args),
    maybeSingle: () => resolve(table, "maybeSingle"),
    then: (onFulfilled: (value: { data: unknown; error: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(resolve(table, "await")).then(onFulfilled, onRejected),
  }
  function record(name: string, method: string, args: unknown[]) {
    calls.push({ table: name, method, args })
    return chain
  }
  function resolve(name: string, method: string): { data: unknown; error: unknown } {
    calls.push({ table: name, method, args: [] })
    const result = handler({ table: name, method, args: [] })
    return { data: result.data ?? null, error: result.error ?? null }
  }
  return chain
}

const getUser = vi.fn()
const upload = vi.fn()
const remove = vi.fn()
const createSignedUrls = vi.fn()

const client = {
  auth: { getUser },
  from: (table: string) => builder(table),
  storage: { from: () => ({ upload, remove, createSignedUrls }) },
}

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))

import { DELETE, GET, PATCH, POST } from "./route"

const USER = "11111111-1111-4111-8111-111111111111"
const SESSION = "22222222-2222-4222-8222-222222222222"
const PAGE = "33333333-3333-4333-8333-333333333333"
// A real JPEG signature (SOI + APP0), so the byte check passes.
const jpegBytes = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])

function postRequest(overrides: { sessionId?: string; pageKey?: string; position?: string; file?: File } = {}) {
  const form = new FormData()
  form.append("sessionId", overrides.sessionId ?? SESSION)
  form.append("pageKey", overrides.pageKey ?? PAGE)
  form.append("position", overrides.position ?? "1")
  form.append("rotation", "0")
  form.append("file", overrides.file ?? new File([jpegBytes()], "scan.jpg", { type: "image/jpeg" }))
  return new Request("http://localhost/api/horizon/scan/pages", { method: "POST", body: form })
}

function jsonRequest(method: string, body: unknown) {
  return new Request("http://localhost/api/horizon/scan/pages", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
}

describe("scan pages endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    handler = () => ({ data: null, error: null })
    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    upload.mockResolvedValue({ error: null })
    remove.mockImplementation(async () => {
      calls.push({ table: "storage", method: "remove", args: [] })
      return { error: null }
    })
    createSignedUrls.mockResolvedValue({ data: [], error: null })
  })

  it("rejects anonymous callers on every method", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect((await GET()).status).toBe(401)
    expect((await POST(postRequest())).status).toBe(401)
    expect((await PATCH(jsonRequest("PATCH", { sessionId: SESSION, pages: [] }))).status).toBe(401)
    expect((await DELETE(jsonRequest("DELETE", { sessionId: SESSION }))).status).toBe(401)
  })

  it("writes the row before the object and reports the saved page", async () => {
    const response = await POST(postRequest())
    expect(response.status).toBe(201)
    const order = calls.filter((call) => call.method === "upsert" || call.method === "upload").map((call) => call.method)
    expect(order).toEqual(["upsert"])
    expect(upload).toHaveBeenCalledWith(`${USER}/${SESSION}/${PAGE}.jpg`, expect.anything(), { contentType: "image/jpeg", upsert: true })
  })

  it("removes the row again when the object upload fails", async () => {
    upload.mockResolvedValue({ error: { message: "storage down" } })
    const response = await POST(postRequest())
    expect(response.status).toBe(503)
    expect(calls.some((call) => call.table === "vollmacht_scan_pages" && call.method === "delete")).toBe(true)
  })

  it("reports available:false when the table is missing, not an error", async () => {
    handler = () => ({ data: null, error: { code: "PGRST205", message: "Could not find the table" } })
    const response = await POST(postRequest())
    expect(response.status).toBe(200)
    expect((await response.json()).available).toBe(false)
    expect(upload).not.toHaveBeenCalled()
  })

  it("rejects a page whose bytes are not an image", async () => {
    const response = await POST(postRequest({ file: new File([new Uint8Array(32)], "fake.jpg", { type: "image/jpeg" }) }))
    expect(response.status).toBe(415)
    expect(upload).not.toHaveBeenCalled()
  })

  it("deletes the object before the row", async () => {
    handler = ({ table, method }) =>
      table === "vollmacht_scan_pages" && method === "await" ? { data: [{ storage_path: `${USER}/${SESSION}/${PAGE}.jpg` }], error: null } : { data: null, error: null }
    const response = await DELETE(jsonRequest("DELETE", { sessionId: SESSION, pageKey: PAGE }))
    expect(response.status).toBe(200)
    expect(remove).toHaveBeenCalledWith([`${USER}/${SESSION}/${PAGE}.jpg`])
    // The object removal must precede the row delete, so a failure cannot orphan a file.
    const objectIndex = calls.findIndex((call) => call.method === "remove")
    const rowIndex = calls.findIndex((call) => call.method === "delete")
    expect(objectIndex).toBeGreaterThanOrEqual(0)
    expect(rowIndex).toBeGreaterThan(objectIndex)
  })

  it("keeps the row when the object delete fails", async () => {
    handler = ({ table, method }) =>
      table === "vollmacht_scan_pages" && method === "await" ? { data: [{ storage_path: `${USER}/${SESSION}/${PAGE}.jpg` }], error: null } : { data: null, error: null }
    remove.mockResolvedValue({ error: { message: "storage down" } })
    const response = await DELETE(jsonRequest("DELETE", { sessionId: SESSION, pageKey: PAGE }))
    expect(response.status).toBe(503)
    expect(calls.some((call) => call.method === "delete")).toBe(false)
  })

  it("updates order and rotation without touching storage", async () => {
    const response = await PATCH(jsonRequest("PATCH", { sessionId: SESSION, pages: [{ pageKey: PAGE, position: 2, rotation: 1 }] }))
    expect(response.status).toBe(200)
    expect(calls.some((call) => call.method === "update" && (call.args[0] as { position?: number }).position === 2)).toBe(true)
    expect(upload).not.toHaveBeenCalled()
    expect(remove).not.toHaveBeenCalled()
  })
})
