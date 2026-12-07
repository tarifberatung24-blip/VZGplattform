import { beforeEach, describe, expect, it, vi } from "vitest"

type Row = Record<string, unknown>
let existingDecision: Row | null = null
let inserted: Row[] = []

function chain(result: unknown): any {
  const handler: ProxyHandler<any> = {
    get(_t, prop) {
      if (prop === "then") return (resolve: any) => Promise.resolve(result).then(resolve)
      if (prop === "maybeSingle") return async () => result
      if (prop === "single") return async () => result
      if (prop === "limit") return async () => result
      return (..._args: any[]) => new Proxy({}, handler)
    },
  }
  return new Proxy({}, handler)
}

function makeAdmin() {
  return {
    from(table: string) {
      if (table === "welcome_desk_candidate_agent_events") {
        return {
          select() {
            return chain({ data: { id: "evt-source", candidate_id: "11111111-1111-1111-1111-111111111111", organization_id: "org-1", event_type: "review_requested", idempotency_key: "rk", evidence: {} }, error: null, })
          },
          insert(payload: Row) {
            inserted.push(payload)
            const row = { id: "evt-new", ...payload, created_at: "2026-12-07T00:00:00Z" }
            return { select() { return { maybeSingle: async () => ({ data: row, error: null }) } } }
          },
        }
      }
      if (table === "organization_members") {
        return { select() { return { eq() { return { in: async () => ({ data: [], error: null }) } } } } }
      }
      return chain({ data: null, error: null })
    },
    auth: { admin: { listUsers: async () => ({ data: { users: [] } }) } },
  }
}

let selectCall = 0
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) } }),
}))
vi.mock("@/lib/office/supabase/admin", () => ({
  createAdminClient: () => {
    selectCall = 0
    const admin = makeAdmin()
    const orig = admin.from.bind(admin)
    admin.from = (table: string) => {
      if (table === "welcome_desk_candidate_agent_events") {
        return {
          select() {
            selectCall += 1
            // 1st select: source event lookup; 2nd: existing decisions lookup
            if (selectCall === 1) return chain({ data: { id: "evt-source", candidate_id: "11111111-1111-1111-1111-111111111111", organization_id: "org-1", event_type: "review_requested", idempotency_key: "rk", evidence: {} }, error: null })
            return chain({ data: existingDecision ? [existingDecision] : [], error: null })
          },
          insert(payload: Row) {
            inserted.push(payload)
            const row = { id: "evt-new", ...payload, created_at: "2026-12-07T00:00:00Z" }
            return { select() { return { maybeSingle: async () => ({ data: row, error: null }) } } }
          },
        }
      }
      return orig(table)
    }
    return admin
  },
}))
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, retryAfter: 0 }) }))
vi.mock("@/lib/welcome-desk/candidate-server", () => ({
  authorizeCandidateHiringAccess: async () => ({ kind: "ok", organizationId: "org-1", role: "owner", candidate: { id: "11111111-1111-1111-1111-111111111111" } }),
}))
vi.mock("@/lib/welcome-desk/notifications", () => ({
  dispatchWelcomeDeskNotification: async () => ({ inApp: { inserted: 0, skipped: true }, webhook: { sent: false, skipped: true }, email: { sent: 0, skipped: true } }),
  listOrgAdminRecipients: async () => ["user-1"],
}))

import { POST } from "@/app/api/horizon/welcome-desk/candidates/[id]/agent-events/[eventId]/decision/route"

describe("WD-06 decision route", () => {
  beforeEach(() => { existingDecision = null; inserted = []; selectCall = 0 })

  it("rejects conflicting terminal decision with 409", async () => {
    existingDecision = { id: "evt-approved", event_type: "review_approved" }
    const req = new Request("http://localhost", { method: "POST", body: JSON.stringify({ decision: "reject" }) })
    const res = await POST(req, { params: Promise.resolve({ id: "11111111-1111-1111-1111-111111111111", eventId: "22222222-2222-2222-2222-222222222222" }) })
    expect(res.status).toBe(409)
    const body = await res.json() as { code?: string }
    expect(body.code).toBe("CANDIDATE_AGENT_EVENT_CONFLICT")
    expect(inserted).toHaveLength(0)
  })

  it("returns duplicate for same terminal decision", async () => {
    existingDecision = { id: "evt-approved", event_type: "review_approved" }
    const req = new Request("http://localhost", { method: "POST", body: JSON.stringify({ decision: "approve" }) })
    const res = await POST(req, { params: Promise.resolve({ id: "11111111-1111-1111-1111-111111111111", eventId: "22222222-2222-2222-2222-222222222222" }) })
    expect(res.status).toBe(200)
    const body = await res.json() as { duplicate?: boolean }
    expect(body.duplicate).toBe(true)
  })
})
