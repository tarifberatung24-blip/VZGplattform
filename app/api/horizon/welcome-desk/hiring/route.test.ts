import { beforeEach, describe, expect, it, vi } from "vitest"

type Call = { table: string; method: string; args: unknown[] }
const calls: Call[] = []
let resolveQuery: (table: string, queryCalls: Call[]) => { data?: unknown; error?: unknown } = () => ({ data: null, error: null })

function builder(table: string) {
  const queryCalls: Call[] = []
  const chain = {
    select: (...args: unknown[]) => record("select", args),
    insert: (...args: unknown[]) => record("insert", args),
    update: (...args: unknown[]) => record("update", args),
    eq: (...args: unknown[]) => record("eq", args),
    order: (...args: unknown[]) => record("order", args),
    single: () => record("single", []),
    maybeSingle: () => record("maybeSingle", []),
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
const CANDIDATE = "22222222-2222-4222-8222-222222222222"
const CASE = "33333333-3333-4333-8333-333333333333"
const getUser = vi.fn()
const client = { auth: { getUser }, from: (table: string) => builder(table) }

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))

import { GET, PATCH, POST } from "./route"

function request(method: string, body?: unknown) {
  return new Request("http://localhost/api/horizon/welcome-desk/hiring", {
    method,
    ...(body === undefined ? {} : {
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  })
}

describe("Horizon Manager hiring API", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    resolveQuery = () => ({ data: null, error: null })
    getUser.mockResolvedValue({ data: { user: { id: USER } } })
  })

  it("requires authentication", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect((await GET()).status).toBe(401)
  })

  it("stores a validated candidate under the authenticated owner", async () => {
    resolveQuery = (table, queryCalls) => {
      if (table !== "welcome_desk_hiring_candidates") return { data: null }
      if (queryCalls.some((call) => call.method === "insert")) {
        return { data: { id: CANDIDATE, owner_id: USER, name: "Anna", stage: "new" } }
      }
      return { data: null }
    }

    const response = await POST(request("POST", {
      name: " Anna ",
      role: " Nurse ",
      site: " Berlin ",
      language: "ro",
      contact: " anna@example.test ",
    }))
    expect(response.status).toBe(201)
    const payload = calls.find((call) => call.table === "welcome_desk_hiring_candidates" && call.method === "insert")?.args[0]
    expect(payload).toMatchObject({
      owner_id: USER,
      name: "Anna",
      role: "Nurse",
      site: "Berlin",
      language: "ro",
      contact: "anna@example.test",
      stage: "new",
    })
  })

  it("only moves an owned candidate and records its owned Welcome Desk case", async () => {
    resolveQuery = (table, queryCalls) => {
      if (table === "cases") return { data: { id: CASE, title: "Welcome Desk · Anna · Berlin" } }
      if (table === "welcome_desk_hiring_candidates") {
        const ownerFilter = queryCalls.some((call) => call.method === "eq" && call.args[0] === "owner_id" && call.args[1] === USER)
        return { data: ownerFilter ? { id: CANDIDATE, stage: "onboarding", onboarding_case_id: CASE } : null }
      }
      return { data: null }
    }

    const response = await PATCH(request("PATCH", {
      candidateId: CANDIDATE,
      stage: "onboarding",
      caseId: CASE,
    }))
    expect(response.status).toBe(200)
    expect(calls).toContainEqual({ table: "cases", method: "eq", args: ["owner_id", USER] })
    expect(calls).toContainEqual({
      table: "welcome_desk_hiring_candidates",
      method: "eq",
      args: ["owner_id", USER],
    })
    expect(calls.find((call) => call.table === "welcome_desk_hiring_candidates" && call.method === "update")?.args[0])
      .toMatchObject({ stage: "onboarding", onboarding_case_id: CASE })
  })

  it("does not allow a candidate to be attached to a foreign case", async () => {
    resolveQuery = (table) => table === "cases" ? { data: null } : { data: null }
    const response = await PATCH(request("PATCH", {
      candidateId: CANDIDATE,
      stage: "onboarding",
      caseId: CASE,
    }))
    expect(response.status).toBe(404)
    expect(calls.some((call) => call.table === "welcome_desk_hiring_candidates" && call.method === "update")).toBe(false)
  })
})
