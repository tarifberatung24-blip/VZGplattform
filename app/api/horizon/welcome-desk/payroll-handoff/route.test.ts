import { beforeEach, describe, expect, it, vi } from "vitest"

const OWNER = "11111111-1111-4111-8111-111111111111"
const ADMIN = "22222222-2222-4222-8222-222222222222"
const MEMBER = "33333333-3333-4333-8333-333333333333"
const WORKER = "55555555-5555-4555-8555-555555555555"
const ORG = "66666666-6666-4666-8666-666666666666"
const CASE = "44444444-4444-4444-8444-444444444444"

const state = vi.hoisted(() => ({
  userId: "22222222-2222-4222-8222-222222222222" as string | null,
  role: "admin" as string,
  organizationId: "66666666-6666-4666-8666-666666666666" as string | null,
  rows: [] as Array<Record<string, unknown>>,
  handoff: [] as Array<{ value: string; created_at: string }>,
  insertError: null as null | { code: string; message: string },
  audit: vi.fn(async () => true),
  auditError: null as null | { code: string; message: string },
  deletes: [] as Array<{ table: string; filters: unknown[][] }>,
  adminAvailable: true,
  inserts: [] as Array<{ table: string; value: Record<string, unknown> }>,
  notify: vi.fn(),
}))

function builder(table: string) {
  let mode: "select" | "insert" | "delete" = "select"
  const filters: unknown[][] = []
  const chain: Record<string, unknown> = {}
  const self = () => chain
  Object.assign(chain, {
    select: self, in: self, limit: self,
    eq: (...args: unknown[]) => {
      filters.push(args)
      return chain
    },
    delete: () => {
      mode = "delete"
      state.deletes.push({ table, filters })
      return chain
    },
    insert: (value: Record<string, unknown>) => {
      mode = "insert"
      state.inserts.push({ table, value })
      return chain
    },
    maybeSingle: async () => ({ data: table === "cases" ? { institution: "Berlin Klinik" } : null, error: null }),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(result()).then(resolve, reject),
  })
  function result() {
    if (mode === "insert") {
      if (table === "extracted_facts") return { data: null, error: state.insertError }
      if (table === "audit_events") return { data: null, error: state.auditError }
      return { data: null, error: null }
    }
    if (mode === "delete") return { data: null, error: null }
    if (table === "welcome_desk_checklist_items") return { data: state.rows, error: null }
    if (table === "organization_members") {
      return {
        data: [
          { user_id: OWNER, role: "owner" },
          { user_id: ADMIN, role: "admin" },
          { user_id: MEMBER, role: "member" },
          { user_id: WORKER, role: "worker" },
        ],
        error: null,
      }
    }
    if (table === "profiles") return { data: [{ id: ADMIN, display_name: "Mara Admin" }], error: null }
    if (table === "extracted_facts") return { data: state.handoff, error: null }
    return { data: null, error: null }
  }
  return chain
}

const client = {
  auth: { getUser: async () => ({ data: { user: state.userId ? { id: state.userId } : null } }) },
  from: (table: string) => builder(table),
}

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => (state.adminAvailable ? { from: (table: string) => builder(table) } : null) }))
vi.mock("@/lib/office/supabase/record-audit-event", () => ({ recordAuditEvent: state.audit }))
vi.mock("@/lib/welcome-desk/notifications", () => ({
  dispatchWelcomeDeskNotification: state.notify,
  listOrgAdminRecipients: async () => [OWNER, ADMIN],
}))
vi.mock("@/lib/welcome-desk/server-access", async () => {
  const access = await import("@/lib/welcome-desk/access")
  return {
    authorizeWelcomeDeskCase: async (_client: unknown, userId: string, caseId: string, action: "case" | "hiring" | "payroll_handoff" = "case") => {
      if (caseId !== CASE) return { kind: "not_found" }
      const caseRecord = {
        id: CASE,
        owner_id: OWNER,
        title: "Welcome Desk · Ana · Berlin",
        conversation_locale: "bg",
        horizon_module: "unterlagen_erklaeren",
        organization_id: state.organizationId,
      }
      const memberships = state.organizationId ? [{ organizationId: state.organizationId, role: state.role }] : []
      if (!access.canAccessWelcomeDeskCase({ userId, caseRecord, memberships, action })) {
        return caseRecord.organization_id === null ? { kind: "not_found" } : { kind: "forbidden" }
      }
      return { kind: "allowed", caseRecord, role: state.organizationId ? state.role : null }
    },
  }
})

import { GET, POST } from "./route"

const READY_ROWS = ["anmeldung", "steuer_id", "sv_nummer", "krankenkasse", "bankkonto"].map((step_key) => ({
  step_key, status: "done", note: null, due_date: "2026-12-20", assignee_id: MEMBER, updated_at: "2026-12-08T09:00:00Z",
}))

const post = (body: unknown) => POST(new Request("http://localhost/api/horizon/welcome-desk/payroll-handoff", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
}))
const get = (caseId: string) => GET(new Request(`http://localhost/api/horizon/welcome-desk/payroll-handoff?caseId=${caseId}`))

describe("payroll handoff route", () => {
  beforeEach(() => {
    state.userId = ADMIN
    state.role = "admin"
    state.organizationId = ORG
    state.rows = READY_ROWS.map((row) => ({ ...row }))
    state.handoff = []
    state.insertError = null
    state.auditError = null
    state.audit.mockReset()
    state.audit.mockResolvedValue(true)
    state.deletes = []
    state.adminAvailable = true
    state.inserts = []
    state.notify.mockReset()
  })

  it("requires authentication", async () => {
    state.userId = null
    expect((await post({ caseId: CASE })).status).toBe(401)
    expect((await get(CASE)).status).toBe(401)
  })

  it("rejects malformed case ids", async () => {
    expect((await post({ caseId: "nope" })).status).toBe(400)
    expect((await get("nope")).status).toBe(400)
  })

  it("summarizes readiness, staff without workers, and no identifier values", async () => {
    const response = await get(CASE)
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.readiness.ready).toBe(true)
    expect(body.metaAvailable).toBe(true)
    expect(body.mayHandOff).toBe(true)
    expect(body.institution).toBe("Berlin Klinik")
    expect(body).not.toHaveProperty("startDate")
    expect(body.staff.map((row: { userId: string }) => row.userId)).toEqual([OWNER, ADMIN, MEMBER])
    expect(body.staff.find((row: { userId: string }) => row.userId === ADMIN).displayName).toBe("Mara Admin")
    expect(JSON.stringify(body)).not.toMatch(/iban|steuer_id_value|sv_number_value/i)
  })

  it("hands off a ready case once: fact, audit event and notification", async () => {
    const response = await post({ caseId: CASE })
    expect(response.status).toBe(201)
    const fact = state.inserts.find((row) => row.table === "extracted_facts")?.value
    expect(fact).toMatchObject({
      owner_id: OWNER,
      case_id: CASE,
      organization_id: ORG,
      key: "welcome_desk_payroll_handoff",
      value: ADMIN,
      idempotency_key: `welcome-desk-payroll-handoff:${CASE}`,
    })
    // The acting admin is not the case owner: the real actor is recorded and the
    // case travels in metadata, because the audit FK binds case_id to the owner.
    expect(state.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      actorId: ADMIN,
      caseId: null,
      action: "welcome_desk.payroll_handoff",
      metadata: expect.objectContaining({ caseId: CASE, caseOwnerId: OWNER, automated: false, organizationId: ORG }),
    }))
    expect(state.notify).toHaveBeenCalledWith(expect.objectContaining({
      organizationId: ORG,
      kind: "onboarding_status",
      recipientUserIds: [OWNER, ADMIN],
      dedupeKey: `wd-payroll-handoff:${CASE}`,
    }))
  })

  it("refuses a case that is not payroll-ready and writes nothing", async () => {
    state.rows = state.rows.map((row) => (row.step_key === "sv_nummer" ? { ...row, status: "blocked" } : row))
    const response = await post({ caseId: CASE })
    expect(response.status).toBe(409)
    const body = await response.json()
    expect(body.code).toBe("WELCOME_DESK_PAYROLL_NOT_READY")
    expect(body.readiness.missing).toEqual(["sv_nummer"])
    expect(state.inserts).toHaveLength(0)
    expect(state.audit).not.toHaveBeenCalled()
    expect(state.notify).not.toHaveBeenCalled()
  })

  it("refuses a second handoff (existing record or unique-index race)", async () => {
    state.handoff = [{ value: OWNER, created_at: "2026-12-08T10:00:00Z" }]
    const first = await post({ caseId: CASE })
    expect(first.status).toBe(409)
    expect((await first.json()).code).toBe("WELCOME_DESK_PAYROLL_ALREADY_HANDED_OFF")

    state.handoff = []
    state.insertError = { code: "23505", message: "duplicate key value violates unique constraint" }
    const race = await post({ caseId: CASE })
    expect(race.status).toBe(409)
    expect(state.audit).not.toHaveBeenCalled()
    expect(state.notify).not.toHaveBeenCalled()
  })

  it("forbids members (HR operators) and workers from handing off", async () => {
    for (const role of ["member", "worker"]) {
      state.role = role
      const response = await post({ caseId: CASE })
      expect(response.status).toBe(403)
      expect(state.inserts).toHaveLength(0)
    }
  })

  it("lets members read the summary but marks the handoff as not allowed", async () => {
    state.role = "member"
    const body = await (await get(CASE)).json()
    expect(body.mayHandOff).toBe(false)
  })

  it("does not hand off private cases without an organization", async () => {
    state.organizationId = null
    state.userId = OWNER
    expect((await post({ caseId: CASE })).status).toBe(404)
    expect(state.inserts).toHaveLength(0)
  })

  it("fails closed without the service role", async () => {
    state.adminAvailable = false
    expect((await post({ caseId: CASE })).status).toBe(503)
    expect(state.audit).not.toHaveBeenCalled()
  })

  it("degrades when the due-date columns are not migrated yet", async () => {
    let first = true
    const original = client.from
    client.from = (table: string) => {
      const chain = builder(table) as Record<string, unknown>
      if (table === "welcome_desk_checklist_items" && first) {
        first = false
        chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: null, error: { code: "42703", message: "column welcome_desk_checklist_items.due_date does not exist" } }).then(resolve)
      }
      return chain as never
    }
    try {
      const body = await (await get(CASE)).json()
      expect(body.metaAvailable).toBe(false)
      expect(body.readiness.ready).toBe(true)
    } finally {
      client.from = original
    }
  })

  it("records the owner as actor when the owner hands off", async () => {
    state.userId = OWNER
    state.role = "owner"
    expect((await post({ caseId: CASE })).status).toBe(201)
    expect(state.audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ actorId: OWNER, caseId: CASE }))
  })

  it("rolls the handoff back when the audit event cannot be written", async () => {
    state.audit.mockResolvedValue(false)
    const response = await post({ caseId: CASE })
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe("WELCOME_DESK_PAYROLL_AUDIT_FAILED")
    const removed = state.deletes.find((row) => row.table === "extracted_facts")
    expect(removed?.filters).toEqual([["owner_id", OWNER], ["idempotency_key", `welcome-desk-payroll-handoff:${CASE}`]])
    expect(state.notify).not.toHaveBeenCalled()
  })

  it("uses one canonical idempotency key regardless of UUID case", async () => {
    const response = await post({ caseId: CASE.toUpperCase() })
    expect(response.status).toBe(201)
    const fact = state.inserts.find((row) => row.table === "extracted_facts")?.value
    expect(fact).toMatchObject({ case_id: CASE, idempotency_key: `welcome-desk-payroll-handoff:${CASE}` })
  })
})
