import { beforeEach, describe, expect, it, vi } from "vitest"

const ID = "6f1c1c5e-8d0b-4c53-9a53-0d4c2c1d9a11"

type StatusRow = { document_id: string; done_at: string | null; override_date: string | null }
const state = vi.hoisted(() => ({
  signedIn: true,
  ownsDocument: true,
  status: null as null | StatusRow,
  writes: [] as Array<{ op: "insert" | "update"; values: Record<string, unknown> }>,
  audits: [] as Array<{ metadata?: Record<string, unknown> }>,
}))

function chain(result: () => unknown) {
  const builder: Record<string, unknown> = {}
  for (const name of ["select", "eq"]) builder[name] = () => builder
  builder.maybeSingle = async () => ({ data: result(), error: null })
  return builder
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.signedIn ? { id: "user-1" } : null } }) },
    from: (table: string) => {
      if (table === "documents") return chain(() => (state.ownsDocument ? { id: ID } : null))
      return {
        ...chain(() => state.status),
        insert: (values: Record<string, unknown>) => {
          state.writes.push({ op: "insert", values })
          state.status = { document_id: ID, done_at: (values.done_at as string | null) ?? null, override_date: (values.override_date as string | null) ?? null }
          return chain(() => state.status)
        },
        update: (values: Record<string, unknown>) => {
          state.writes.push({ op: "update", values })
          state.status = { ...(state.status as StatusRow), ...values } as StatusRow
          return chain(() => state.status)
        },
      }
    },
  }),
}))
vi.mock("@/lib/supabase/household", () => ({ ensureHousehold: async () => "household-1" }))
vi.mock("@/lib/office/supabase/record-audit-event", () => ({
  recordAuditEvent: async (_client: unknown, event: { metadata?: Record<string, unknown> }) => { state.audits.push(event); return true },
}))

import { POST } from "./route"

const call = (body: unknown, id = ID) =>
  POST(new Request(`https://test.local/api/documents/${id}/deadline`, { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) })
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

beforeEach(() => {
  state.signedIn = true
  state.ownsDocument = true
  state.status = null
  state.writes = []
  state.audits = []
})

describe("POST /api/documents/[id]/deadline", () => {
  it("marks a letter as done with a first insert, then undoes it with an update", async () => {
    const done = await call({ action: "done" })
    expect(done.status).toBe(200)
    expect((await done.json()).state).toEqual({ done: true, overrideDate: null })
    expect(state.writes[0].op).toBe("insert")
    expect(state.writes[0].values).toMatchObject({ document_id: ID, user_id: "user-1" })

    const undo = await call({ action: "undo" })
    expect((await undo.json()).state).toEqual({ done: false, overrideDate: null })
    expect(state.writes[1]).toMatchObject({ op: "update", values: { done_at: null } })
    expect(state.writes[1].values).not.toHaveProperty("document_id")
  })

  it("corrects the date and restarts the reminders", async () => {
    state.status = { document_id: ID, done_at: "2026-10-01T00:00:00Z", override_date: null }
    const date = inDays(10)
    const response = await call({ action: "set_date", date })
    expect((await response.json()).state).toEqual({ done: false, overrideDate: date })
    expect(state.audits[0].metadata).toMatchObject({ entityId: ID, deadlineAction: "set_date" })
    expect(JSON.stringify(state.audits)).not.toContain(date)
  })

  it("rejects an impossible or far-away date and a bad action", async () => {
    expect((await call({ action: "set_date", date: "2026-02-30" })).status).toBe(400)
    expect((await call({ action: "set_date", date: inDays(2000) })).status).toBe(400)
    expect((await call({ action: "set_date" })).status).toBe(400)
    expect((await call({ action: "delete" })).status).toBe(400)
    expect((await call([])).status).toBe(400)
    expect(state.writes).toEqual([])
  })

  it("refuses strangers and someone else's letter", async () => {
    state.signedIn = false
    expect((await call({ action: "done" })).status).toBe(401)
    state.signedIn = true
    state.ownsDocument = false
    expect((await call({ action: "done" })).status).toBe(404)
    expect((await call({ action: "done" }, "not-a-uuid")).status).toBe(404)
    expect(state.writes).toEqual([])
  })
})
