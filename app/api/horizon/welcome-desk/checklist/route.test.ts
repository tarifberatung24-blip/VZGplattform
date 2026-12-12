import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * A fake Supabase client records query shapes while membership authorization and
 * case creation are mocked, so route behavior can be checked without a database.
 */
const calls: { table: string; method: string; args: unknown[] }[] = []
let handler: (call: { table: string; method: string; args: unknown[] }) => { data?: unknown; error?: unknown } = () => ({ data: null, error: null })
const access = vi.hoisted(() => ({
  memberships: [{ organizationId: "33333333-3333-4333-8333-333333333333", role: "owner" }] as ({
    organizationId: string
    role: string
  }[] | null),
  caseRecord: null as ({
    id: "44444444-4444-4444-8444-444444444444",
    owner_id: "11111111-1111-4111-8111-111111111111",
    title: "Welcome Desk · Ana · Site",
    conversation_locale: "ro",
    horizon_module: "unterlagen_erklaeren",
    organization_id: string | null,
  } | null),
}))

function builder(table: string) {
  const chain = {
    select: (...args: unknown[]) => record(table, "select", args),
    insert: (...args: unknown[]) => record(table, "insert", args),
    update: (...args: unknown[]) => record(table, "update", args),
    upsert: (...args: unknown[]) => record(table, "upsert", args),
    eq: (...args: unknown[]) => record(table, "eq", args),
    in: (...args: unknown[]) => record(table, "in", args),
    like: (...args: unknown[]) => record(table, "like", args),
    limit: (...args: unknown[]) => record(table, "limit", args),
    maybeSingle: () => record(table, "maybeSingle", []),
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

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => null }))
vi.mock("@/lib/horizon/case", () => ({ createCaseEngine: async () => ({ repository: { createCase }, userId: USER, configured: true }) }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  loadWelcomeDeskMemberships: async () => access.memberships,
  authorizeWelcomeDeskCase: async (_supabase: unknown, userId: string, caseId: string) => {
    if (!access.caseRecord || caseId !== access.caseRecord.id || access.caseRecord.owner_id !== userId) return { kind: "not_found" }
    return { kind: "allowed", caseRecord: access.caseRecord, role: null }
  },
}))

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
    access.memberships = [{ organizationId: "33333333-3333-4333-8333-333333333333", role: "owner" }]
    access.caseRecord = {
      id: CASE,
      owner_id: USER,
      title: "Welcome Desk · Ana · Site",
      conversation_locale: "ro",
      horizon_module: "unterlagen_erklaeren",
      organization_id: null,
    }
    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    createCase.mockResolvedValue({ data: { id: CASE }, error: null })
  })

  it("rejects anonymous callers on every method", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect((await POST(jsonRequest("POST", { name: "A", language: "bg", employerName: "S" }))).status).toBe(401)
    expect((await GET(new Request(`http://localhost/api/horizon/welcome-desk/checklist?caseId=${CASE}`))).status).toBe(401)
    expect((await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", status: "done" }))).status).toBe(401)
  })

  it("creates a worker case and a seven-step checklist (the work-permit step is optional)", async () => {
    const response = await POST(jsonRequest("POST", { name: "Anna Petrova", language: "ro", employerName: "WWL-flex" }))
    expect(response.status).toBe(201)
    const body = await response.json()
    expect(body.caseId).toBe(CASE)
    expect(body.checklist).toHaveLength(7)
    expect(body.progress.applicable).toBe(6)
    // The case builder decides the module and the worker language, not the route.
    expect(createCase).toHaveBeenCalledWith(expect.objectContaining({ module: "unterlagen_erklaeren", conversationLocale: "ro" }))
    // The checklist rows are owner-scoped.
    const insert = calls.find((call) => call.table === "welcome_desk_checklist_items" && call.method === "insert")
    const rows = insert?.args[0] as { owner_id: string; worker_language: string }[]
    expect(rows.every((row) => row.owner_id === USER)).toBe(true)
    expect(rows.every((row) => row.worker_language === "ro")).toBe(true)
  })

  it("shares the case with the caller's only organization", async () => {
    const org = "33333333-3333-4333-8333-333333333333"
    access.memberships = [{ organizationId: org, role: "owner" }]
    createCase.mockResolvedValue({ data: { id: CASE, organizationId: org }, error: null })
    const response = await POST(jsonRequest("POST", { name: "Ana", language: "bg", employerName: "Site" }))
    expect(response.status).toBe(201)
    expect(createCase).toHaveBeenCalledWith(expect.objectContaining({ organizationId: org }))
    const body = await response.json()
    expect(body.organizationId).toBe(org)
    expect(body.invitePath).toMatch(/^\/welcome-desk\/join\/[A-Za-z0-9_-]{43}$/)
  })

  it("refuses an organization the caller does not belong to", async () => {
    access.memberships = [{ organizationId: "33333333-3333-4333-8333-333333333333", role: "member" }]
    const response = await POST(jsonRequest("POST", {
      name: "Ana",
      language: "bg",
      employerName: "Site",
      organizationId: "44444444-4444-4444-8444-444444444444",
    }))
    expect(response.status).toBe(403)
    expect(createCase).not.toHaveBeenCalled()
  })

  it("fails closed when agency membership cannot be verified", async () => {
    access.memberships = null
    const response = await POST(jsonRequest("POST", { name: "Ana", language: "bg", employerName: "Site" }))
    expect(response.status).toBe(503)
    expect(createCase).not.toHaveBeenCalled()
  })

  it("lists the site's welcome desk cases with checklist statuses", async () => {
    handler = ({ table }) => {
      if (table === "cases") {
        return { data: [{ id: CASE, title: "Welcome Desk · Ana · Site", institution: "Site", organization_id: "33333333-3333-4333-8333-333333333333", conversation_locale: "ro", owner_id: USER, horizon_module: "unterlagen_erklaeren" }], error: null }
      }
      if (table === "welcome_desk_checklist_items") {
        return { data: [{ case_id: CASE, step_key: "anmeldung", status: "done", note: null }], error: null }
      }
      return { data: [], error: null }
    }
    const response = await GET(new Request("http://localhost/api/horizon/welcome-desk/checklist"))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.cases).toHaveLength(1)
    expect(body.cases[0].checklist).toHaveLength(7)
    expect(body.cases[0].progress.done).toBe(1)
    expect(body.cases[0].language).toBe("ro")
  })

  it("refuses to mark Krankenkasse done without Art. 9 consent", async () => {
    handler = ({ table }) => table === "extracted_facts"
      ? { data: [], error: null }
      : { data: null, error: null }
    const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "krankenkasse", status: "done" }))
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ code: "ART9_CONSENT_REQUIRED" })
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
    expect(body.checklist).toHaveLength(7)
  })

  it("normalizes a partial read into the full seven steps", async () => {
    handler = ({ table }) =>
      table === "welcome_desk_checklist_items"
        ? { data: [{ case_id: CASE, step_key: "krankenkasse", status: "done", note: null }], error: null }
        : { data: null, error: null }
    const response = await GET(new Request(`http://localhost/api/horizon/welcome-desk/checklist?caseId=${CASE}`))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.checklist).toHaveLength(7)
    expect(body.progress.done).toBe(1)
  })

  it("rejects a malformed case id", async () => {
    expect((await GET(new Request("http://localhost/api/horizon/welcome-desk/checklist?caseId=nope"))).status).toBe(400)
  })

  it("updates one step and returns the new progress", async () => {
    handler = ({ table, method }) => {
      if (table === "extracted_facts") return { data: [], error: null }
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

  it("sets a due date and an assignee without touching status or note", async () => {
    const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", dueDate: "2027-01-15", assigneeId: USER }))
    expect(response.status).toBe(200)
    const update = calls.find((call) => call.method === "update")?.args[0] as Record<string, unknown>
    expect(update).toEqual({ due_date: "2027-01-15", assignee_id: USER, updated_by: USER })
    expect(update).not.toHaveProperty("status")
    expect(update).not.toHaveProperty("note")
  })

  it("keeps the existing note when only the status changes", async () => {
    const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", status: "done" }))
    expect(response.status).toBe(200)
    const update = calls.find((call) => call.method === "update")?.args[0] as Record<string, unknown>
    expect(update).toHaveProperty("status", "done")
    expect(update).not.toHaveProperty("note")
  })

  it("clears a due date and an assignee with null", async () => {
    const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", dueDate: null, assigneeId: null }))
    expect(response.status).toBe(200)
    const update = calls.find((call) => call.method === "update")?.args[0] as Record<string, unknown>
    expect(update).toEqual({ due_date: null, assignee_id: null, updated_by: USER })
  })

  it("rejects an invalid due date or assignee before any write", async () => {
    for (const body of [
      { dueDate: "2027-02-30" },
      { dueDate: "next week" },
      { assigneeId: "not-a-uuid" },
    ]) {
      calls.length = 0
      const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", ...body }))
      expect(response.status).toBe(400)
      expect((await response.json()).code).toBe("WELCOME_DESK_STEP_META_INVALID")
      expect(calls.some((call) => call.method === "update")).toBe(false)
    }
  })

  it("rejects an assignee who is not staff of the case", async () => {
    const stranger = "99999999-9999-4999-8999-999999999999"
    const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", assigneeId: stranger }))
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe("WELCOME_DESK_ASSIGNEE_INVALID")
    expect(calls.some((call) => call.method === "update")).toBe(false)
  })

  it("rejects a body with neither status nor due date/assignee", async () => {
    expect((await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung" }))).status).toBe(400)
  })

  it("reports the due-date columns as unavailable before the migration is applied", async () => {
    handler = ({ table }) => (table === "welcome_desk_checklist_items" && calls.some((call) => call.method === "update")
      ? { error: { code: "PGRST204", message: "Could not find the 'due_date' column of 'welcome_desk_checklist_items'" } }
      : { data: [], error: null })
    const response = await PATCH(jsonRequest("PATCH", { caseId: CASE, stepKey: "anmeldung", dueDate: "2027-01-15" }))
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe("WELCOME_DESK_STEP_META_UNAVAILABLE")
  })
})
