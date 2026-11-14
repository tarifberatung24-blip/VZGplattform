import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * A fake Supabase client whose query builders are thenable and record calls, so
 * the route's owner filter and its graceful degradation can be asserted without
 * a database. `createCaseEngine` is mocked so no real case row is written.
 */
const calls: { table: string; method: string; args: unknown[] }[] = []
let handler: (call: { table: string; method: string; args: unknown[] }) => { data?: unknown; error?: unknown } = () => ({ data: null, error: null })

function builder(table: string) {
  const chain = {
    select: (...args: unknown[]) => record(table, "select", args),
    insert: (...args: unknown[]) => record(table, "insert", args),
    update: (...args: unknown[]) => record(table, "update", args),
    eq: (...args: unknown[]) => record(table, "eq", args),
    then: (onFulfilled: (value: { data: unknown; error: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(resolve(table)).then(onFulfilled, onRejected),
  }
  function record(name: string, method: string, args: unknown[]) {
    calls.push({ table: name, method, args })
    return chain
  }
  function resolve(name: string): { data: unknown; error: unknown } {
    calls.push({ table: name, method: "await", args: [] })
    const result = handler({ table: name, method: "await", args: [] })
    return { data: result.data ?? null, error: result.error ?? null }
  }
  return chain
}

const getUser = vi.fn()
const createCase = vi.fn()
const client = { auth: { getUser }, from: (table: string) => builder(table) }

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))
vi.mock("@/lib/horizon/case", () => ({ createCaseEngine: async () => ({ repository: { createCase }, userId: USER, configured: true }) }))

import { GET, PATCH, POST } from "./route"

const USER = "11111111-1111-4111-8111-111111111111"
const CASE = "44444444-4444-4444-8444-444444444444"

function jsonRequest(method: string, body: unknown) {
  return new Request("http://localhost/api/horizon/welcome-desk/checklist", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("welcome desk checklist endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    handler = () => ({ data: null, error: null })
    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    createCase.mockResolvedValue({ data: { id: CASE }, error: null })
  })

  it("rejects anonymous callers on every method", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect((await POST(jsonRequest("POST", { name: "A", language: "bg", employerName: "S" }))).status).toBe(401)
    expect((await GET(new Request(`http://localhost/api/horizon/welcome-desk/checklist?caseId=${CASE}`))).status).toBe(401)
    expect((await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", status: "done" }))).status).toBe(401)
  })

  it("creates a worker case and a six-step checklist", async () => {
    const response = await POST(jsonRequest("POST", { name: "Anna Petrova", language: "ro", employerName: "WWL-flex" }))
    expect(response.status).toBe(201)
    const body = await response.json()
    expect(body.caseId).toBe(CASE)
    expect(body.checklist).toHaveLength(6)
    expect(body.progress.applicable).toBe(6)
    // The case builder decides the module and the worker language, not the route.
    expect(createCase).toHaveBeenCalledWith(expect.objectContaining({ module: "unterlagen_erklaeren", conversationLocale: "ro" }))
    // The checklist rows are owner-scoped.
    const insert = calls.find((call) => call.table === "welcome_desk_checklist_items" && call.method === "insert")
    const rows = insert?.args[0] as { owner_id: string; worker_language: string }[]
    expect(rows.every((row) => row.owner_id === USER)).toBe(true)
    expect(rows.every((row) => row.worker_language === "ro")).toBe(true)
  })

  it("rejects an incomplete intake before creating a case", async () => {
    expect((await POST(jsonRequest("POST", { name: "", language: "bg", employerName: "S" }))).status).toBe(400)
    expect((await POST(jsonRequest("POST", { name: "A", language: "fr", employerName: "S" }))).status).toBe(400)
    expect(createCase).not.toHaveBeenCalled()
  })

  it("still returns the case when the checklist table is missing", async () => {
    handler = () => ({ data: null, error: { code: "PGRST205", message: "Could not find the table" } })
    const response = await POST(jsonRequest("POST", { name: "Anna", language: "bg", employerName: "Site" }))
    expect(response.status).toBe(201)
    const body = await response.json()
    expect(body.available).toBe(false)
    expect(body.caseId).toBe(CASE)
    expect(body.checklist).toHaveLength(6)
  })

  it("normalizes a partial read into the full six steps", async () => {
    handler = ({ table }) =>
      table === "welcome_desk_checklist_items"
        ? { data: [{ case_id: CASE, step_key: "krankenkasse", status: "done", note: null }], error: null }
        : { data: null, error: null }
    const response = await GET(new Request(`http://localhost/api/horizon/welcome-desk/checklist?caseId=${CASE}`))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.checklist).toHaveLength(6)
    expect(body.progress.done).toBe(1)
  })

  it("rejects a malformed case id", async () => {
    expect((await GET(new Request("http://localhost/api/horizon/welcome-desk/checklist?caseId=nope"))).status).toBe(400)
  })

  it("updates one step and returns the new progress", async () => {
    handler = ({ table, method }) => {
      if (table !== "welcome_desk_checklist_items") return { data: null, error: null }
      if (method === "await" && calls.some((call) => call.method === "update")) {
        return { data: [{ case_id: CASE, step_key: "anmeldung", status: "done", note: null }], error: null }
      }
      return { data: null, error: null }
    }
    const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", status: "done" }))
    expect(response.status).toBe(200)
    const update = calls.find((call) => call.method === "update")
    expect((update?.args[0] as { status: string }).status).toBe("done")
  })

  it("rejects an unknown step key or status", async () => {
    expect((await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "bogus", status: "done" }))).status).toBe(400)
    expect((await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", status: "bogus" }))).status).toBe(400)
  })
})
