import { beforeEach, describe, expect, it, vi } from "vitest"

type Row = Record<string, unknown>
let candidateReadCount = 0
let candidateFirst: Row
let candidateLinked: Row
let updateCalls = 0
let inviteIssueCalls = 0

function makeSupabase() {
  return {
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    from(table: string) {
      if (table === "welcome_desk_hiring_candidates") {
        return {
          select() {
            return {
              eq() {
                return {
                  in() {
                    return {
                      maybeSingle: async () => {
                        candidateReadCount += 1
                        return { data: candidateReadCount === 1 ? candidateFirst : candidateLinked, error: null }
                      },
                    }
                  },
                }
              },
            }
          },
          update() {
            updateCalls += 1
            return {
              eq() { return { eq() { return { is() { return { select() { return { maybeSingle: async () => ({ data: null, error: null }) } } } } } } } },
            }
          },
        }
      }
      if (table === "welcome_desk_candidate_documents") {
        return { select() { return { eq() { return { eq: async () => ({ data: [], error: null }) } } } } }
      }
      if (table === "welcome_desk_checklist_items") {
        return { upsert: async () => ({ error: null }) }
      }
      return { select() { return { eq() { return { in() { return { maybeSingle: async () => ({ data: null, error: null }) } } } } } } }
    },
  }
}

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => makeSupabase() }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => null }))
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, retryAfter: 0 }) }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  loadWelcomeDeskMemberships: async () => [{ organizationId: "org-1", role: "owner" }],
  authorizeWelcomeDeskCase: async () => ({ kind: "not_found" }),
}))
vi.mock("@/lib/welcome-desk/access", () => ({ mayPerformWelcomeDeskAction: () => true }))
vi.mock("@/lib/horizon/case", () => ({
  createCaseEngine: async () => ({
    configured: true,
    userId: "user-1",
    repository: {
      findCaseByServiceRequestId: async () => ({ data: { id: "case-1" }, error: null }),
      findCaseByFact: async () => ({ data: null, error: null }),
      createCase: async () => ({ data: { id: "case-1" }, error: null }),
    },
  }),
}))
vi.mock("@/lib/welcome-desk/invite", () => ({
  caseInviteExists: async () => false,
  issueCaseInvite: async () => { inviteIssueCalls += 1; return null },
}))
vi.mock("@/lib/welcome-desk/employer-case", () => ({
  buildEmployerCase: () => ({ caseInput: { title: "t" }, checklist: [] }),
}))

import { POST } from "@/app/api/horizon/welcome-desk/onboarding/route"

describe("Welcome Desk onboarding route", () => {
  beforeEach(() => {
    candidateReadCount = 0
    updateCalls = 0
    inviteIssueCalls = 0
    candidateFirst = { id: "11111111-1111-1111-1111-111111111111", owner_id: "user-1", organization_id: "org-1", name: "Ana", role: "Office", site: "HQ", language: "de", contact: "", stage: "hired", onboarding_case_id: null }
    candidateLinked = { ...candidateFirst, stage: "onboarding", onboarding_case_id: "case-1" }
  })

  it("returns already_onboarded when concurrent request linked candidate first (atomic/idempotent)", async () => {
    const req = new Request("http://localhost", { method: "POST", body: JSON.stringify({ candidateId: "11111111-1111-1111-1111-111111111111" }) })
    const res = await POST(req)
    const body = await res.json() as { outcome?: string; caseId?: string }
    expect(res.status).toBe(200)
    expect(body.outcome).toBe("already_onboarded")
    expect(body.caseId).toBe("case-1")
    expect(updateCalls).toBe(1)
    expect(inviteIssueCalls).toBe(0)
  })
})
