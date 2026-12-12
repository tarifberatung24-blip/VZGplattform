import { beforeEach, describe, expect, it, vi } from "vitest"

type Call = { table: string; method: string; args: unknown[] }
const calls: Call[] = []
let resolveQuery: (table: string, queryCalls: Call[]) => { data?: unknown; error?: unknown } = () => ({ data: [], error: null })
const access = vi.hoisted(() => ({
  memberships: [{ organizationId: "44444444-4444-4444-8444-444444444444", role: "admin" }] as { organizationId: string; role: string }[] | null,
  rateAllowed: true,
}))

function builder(table: string) {
  const queryCalls: Call[] = []
  const chain = {
    select: (...args: unknown[]) => record("select", args),
    insert: (...args: unknown[]) => record("insert", args),
    eq: (...args: unknown[]) => record("eq", args),
    in: (...args: unknown[]) => record("in", args),
    then: (onFulfilled: (value: { data?: unknown; error?: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(resolveQuery(table, queryCalls)).then(onFulfilled, onRejected),
  }
  function record(method: string, args: unknown[]) {
    const call = { table, method, args }
    calls.push(call)
    queryCalls.push(call)
    return chain
  }
  return chain
}

const USER = "11111111-1111-4111-8111-111111111111"
const ORG = "44444444-4444-4444-8444-444444444444"
const getUser = vi.fn()
const client = { auth: { getUser }, from: (table: string) => builder(table) }

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  loadWelcomeDeskMemberships: async () => access.memberships,
}))
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: () => ({ allowed: access.rateAllowed, retryAfter: 30 }),
}))

import { POST } from "./route"

const HEADER = "name,role,site,language,contact"
const VALID_CSV = `${HEADER}\nAnna,Nurse,Berlin,bg,anna@example.test`

function request(csv = VALID_CSV, contentType = "text/csv") {
  return new Request("http://localhost/api/horizon/welcome-desk/hiring/import", {
    method: "POST",
    headers: { "content-type": contentType },
    body: csv,
  })
}

describe("Welcome Desk hiring CSV import route", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    access.memberships = [{ organizationId: ORG, role: "admin" }]
    access.rateAllowed = true
    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    resolveQuery = (table, queryCalls) => {
      if (table !== "welcome_desk_hiring_candidates") return { data: [] }
      if (queryCalls.some((call) => call.method === "insert")) {
        return { data: [{ id: "55555555-5555-4555-8555-555555555555" }] }
      }
      return { data: [] }
    }
  })

  it("requires authentication and does not cache the response", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const response = await POST(request())
    expect(response.status).toBe(401)
    expect(response.headers.get("Cache-Control")).toBe("no-store")
  })

  it("denies users without a hiring role", async () => {
    access.memberships = [{ organizationId: ORG, role: "member" }]
    expect((await POST(request())).status).toBe(403)
  })

  it("rejects unsupported content types and malformed CSV", async () => {
    expect((await POST(request(VALID_CSV, "text/plain"))).status).toBe(400)
    expect((await POST(request("not,a,hiring,header\ninvalid"))).status).toBe(400)
  })

  it("returns 429 with Retry-After when rate limited", async () => {
    access.rateAllowed = false
    const response = await POST(request())
    expect(response.status).toBe(429)
    expect(response.headers.get("Retry-After")).toBe("30")
  })

  it("imports valid rows into the authenticated organization with stage hired", async () => {
    const response = await POST(request())
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store")
    expect(await response.json()).toEqual({ imported: 1, skipped: 0, rejected: [] })
    const inserted = calls.find((call) => call.table === "welcome_desk_hiring_candidates" && call.method === "insert")
    expect(inserted?.args[0]).toEqual([{
      owner_id: USER,
      organization_id: ORG,
      name: "Anna",
      role: "Nurse",
      site: "Berlin",
      language: "bg",
      contact: "anna@example.test",
      stage: "hired",
    }])
    expect(calls).toContainEqual({ table: "welcome_desk_hiring_candidates", method: "eq", args: ["organization_id", ORG] })
  })

  it("accepts a bounded multipart CSV file and its selected organization", async () => {
    const form = new FormData()
    form.set("file", new File([VALID_CSV], "hired.csv", { type: "text/csv" }))
    form.set("organizationId", ORG)
    const response = await POST(new Request("http://localhost/api/horizon/welcome-desk/hiring/import", {
      method: "POST",
      body: form,
    }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ imported: 1, skipped: 0, rejected: [] })
  })

  it("skips a contact that already exists in the selected organization", async () => {
    resolveQuery = (table, queryCalls) => table === "welcome_desk_hiring_candidates" &&
      queryCalls.some((call) => call.method === "in")
      ? { data: [{ contact: "anna@example.test" }] }
      : { data: [] }
    const response = await POST(request())
    expect(await response.json()).toEqual({ imported: 0, skipped: 1, rejected: [] })
    expect(calls.some((call) => call.method === "insert")).toBe(false)
  })

  it("returns a clear not-configured response when the candidates table is missing", async () => {
    resolveQuery = () => ({ data: null, error: { code: "42P01", message: "relation does not exist" } })
    const response = await POST(request())
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ code: "HIRING_NOT_CONFIGURED" })
  })
})
