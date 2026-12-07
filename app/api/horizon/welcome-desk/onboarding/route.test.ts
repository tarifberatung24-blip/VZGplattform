import { beforeEach, describe, expect, it, vi } from "vitest"

type Candidate = {
  id: string
  owner_id: string
  organization_id: string | null
  name: string
  role: string | null
  site: string
  language: string
  contact: string | null
  stage: string
  onboarding_case_id: string | null
}

type RepoResult<T> = { data: T; error: string | null }

const OWNER = "11111111-1111-4111-8111-111111111111"
const ORG = "22222222-2222-4222-8222-222222222222"
const OTHER_ORG = "44444444-4444-4444-8444-444444444444"
const CANDIDATE = "55555555-5555-4555-8555-555555555555"
const CASE = "33333333-3333-4333-8333-333333333333"

const state = vi.hoisted(() => ({
  user: { id: "11111111-1111-4111-8111-111111111111" } as { id: string } | null,
  memberships: [{ organizationId: "22222222-2222-4222-8222-222222222222", role: "owner" }] as
    | Array<{ organizationId: string; role: string }>
    | null,
  authorize: (_caseId: string) => ({ kind: "allowed", caseRecord: { id: _caseId, owner_id: "11111111-1111-4111-8111-111111111111", organization_id: "22222222-2222-4222-8222-222222222222" } }) as unknown,
  candidate: null as Candidate | null,
  candidatesMissing: false,
  checklistError: null as { code?: string; message?: string } | null,
  checklistWrites: 0,
  factWrites: 0,
  inviteExists: false,
  issueCalls: 0,
  inviteIssuedAfterLink: false,
  createCalls: 0,
  engine: null as unknown,
}))

function candidateRow(overrides: Partial<Candidate> = {}): Candidate {
  return {
    id: CANDIDATE,
    owner_id: OWNER,
    organization_id: ORG,
    name: "Ivan Petrov",
    role: "Pflegehilfe",
    site: "Pflegeheim Nord",
    language: "bg",
    contact: null,
    stage: "candidate",
    onboarding_case_id: null,
    ...overrides,
  }
}

function fakeSupabase() {
  const from = (table: string) => {
    let op: "select" | "update" | "insert" | "upsert" = "select"
    let payload: Record<string, unknown> = {}
    const filters: Array<[string, unknown]> = []
    let orgList: string[] = []
    const matchCandidate = () => {
      if (!state.candidate) return false
      for (const [col, value] of filters) {
        if ((state.candidate as unknown as Record<string, unknown>)[col] !== value) return false
      }
      return orgList.length === 0 || orgList.includes(state.candidate.organization_id ?? "")
    }
    const execute = (): { data: unknown; error: { code?: string; message?: string } | null } => {
      if (table === "welcome_desk_hiring_candidates") {
        if (state.candidatesMissing) return { data: null, error: { code: "PGRST205", message: "Could not find the table" } }
        if (op === "update") {
          if (!matchCandidate()) return { data: null, error: null }
          Object.assign(state.candidate!, payload)
          return { data: { ...state.candidate }, error: null }
        }
        return { data: matchCandidate() ? { ...state.candidate } : null, error: null }
      }
      return { data: null, error: null }
    }
    const chain = {
      select: () => chain,
      update: (value: Record<string, unknown>) => { op = "update"; payload = value; return chain },
      insert: (value: Record<string, unknown>) => { op = "insert"; payload = value; return chain },
      upsert: (value: Record<string, unknown>) => {
        op = "upsert"
        payload = value
        if (table === "welcome_desk_checklist_items") state.checklistWrites += 1
        return chain
      },
      eq: (col: string, value: unknown) => { filters.push([col, value]); return chain },
      is: (col: string, value: unknown) => { filters.push([col, value]); return chain },
      in: (_col: string, values: string[]) => { orgList = values; return chain },
      limit: () => chain,
      maybeSingle: () => Promise.resolve(execute()),
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => {
        if (table === "extracted_facts" && op === "insert") state.factWrites += 1
        const result = table === "welcome_desk_checklist_items" ? { data: null, error: state.checklistError } : execute()
        return Promise.resolve(result).then(resolve, reject)
      },
    }
    return chain
  }
  return { auth: { getUser: async () => ({ data: { user: state.user } }) }, from }
}

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fakeSupabase() }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => null }))
vi.mock("@/lib/horizon/case", () => ({ createCaseEngine: async () => state.engine }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  loadWelcomeDeskMemberships: async () => state.memberships,
  authorizeWelcomeDeskCase: async (_client: unknown, _user: string, caseId: string) => state.authorize(caseId),
}))
vi.mock("@/lib/welcome-desk/invite", () => ({
  caseInviteExists: async () => state.inviteExists,
  issueCaseInvite: async () => {
    state.issueCalls += 1
    state.inviteIssuedAfterLink = state.candidate?.onboarding_case_id === CASE
    return { token: "T".repeat(43), hash: "h".repeat(64), issuedAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-01-31T00:00:00.000Z", invitePath: `/welcome-desk/join/${"T".repeat(43)}` }
  },
}))

import { POST } from "./route"

function request(candidateId: unknown) {
  return new Request("http://localhost/api/horizon/welcome-desk/onboarding", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ candidateId }),
  })
}

function repository(overrides: {
  byRequest?: RepoResult<{ id: string } | null>
  byFact?: RepoResult<{ id: string } | null>
  create?: RepoResult<{ id: string } | null>
  createRaced?: boolean
} = {}) {
  let requestLookups = 0
  return {
    findCaseByServiceRequestId: vi.fn(async () => {
      requestLookups += 1
      if (overrides.createRaced && requestLookups > 1) return { data: { id: CASE }, error: null }
      return overrides.byRequest ?? { data: null, error: null }
    }),
    findCaseByFact: vi.fn(async () => overrides.byFact ?? { data: null, error: null }),
    createCase: vi.fn(async () => {
      state.createCalls += 1
      if (overrides.createRaced) return { data: null, error: "duplicate key" }
      return overrides.create ?? { data: { id: CASE }, error: null }
    }),
  }
}

function engine(repo: ReturnType<typeof repository>, configured = true) {
  return { configured, repository: configured ? repo : null, userId: configured ? OWNER : null }
}

describe("Welcome Desk candidate onboarding transition", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.user = { id: OWNER }
    state.memberships = [{ organizationId: ORG, role: "owner" }]
    state.authorize = () => ({ kind: "allowed", caseRecord: { id: CASE, owner_id: OWNER, organization_id: ORG } })
    state.candidate = candidateRow()
    state.candidatesMissing = false
    state.checklistError = null
    state.checklistWrites = 0
    state.factWrites = 0
    state.inviteExists = false
    state.issueCalls = 0
    state.inviteIssuedAfterLink = false
    state.createCalls = 0
    state.engine = engine(repository())
  })

  it("requires authentication", async () => {
    state.user = null
    expect((await POST(request(CANDIDATE))).status).toBe(401)
  })

  it("rejects a malformed candidate id", async () => {
    expect((await POST(request("nope"))).status).toBe(400)
  })

  it("forbids a caller without a hiring role", async () => {
    state.memberships = [{ organizationId: ORG, role: "viewer" }]
    expect((await POST(request(CANDIDATE))).status).toBe(403)
  })

  it("never touches a candidate from another organization", async () => {
    state.candidate = candidateRow({ organization_id: OTHER_ORG })
    const response = await POST(request(CANDIDATE))
    expect(response.status).toBe(404)
    expect(state.createCalls).toBe(0)
  })

  it("returns the existing case for an already-onboarded candidate without creating another", async () => {
    state.candidate = candidateRow({ stage: "onboarding", onboarding_case_id: CASE })
    const response = await POST(request(CANDIDATE))
    expect(response.status).toBe(200)
    expect((await response.json()).outcome).toBe("already_onboarded")
    expect(state.createCalls).toBe(0)
    expect(state.issueCalls).toBe(0)
  })

  it("creates one case, checklist, invite and link on the first call", async () => {
    const response = await POST(request(CANDIDATE))
    expect(response.status).toBe(201)
    const body = await response.json()
    expect(body.outcome).toBe("created")
    expect(body.caseId).toBe(CASE)
    expect(body.invitePath).toMatch(/^\/welcome-desk\/join\//)
    expect(state.createCalls).toBe(1)
    expect(state.checklistWrites).toBe(1)
    expect(state.factWrites).toBe(1)
    expect(state.issueCalls).toBe(1)
    expect(state.inviteIssuedAfterLink).toBe(true)
    expect(state.candidate?.stage).toBe("onboarding")
    expect(state.candidate?.onboarding_case_id).toBe(CASE)
  })

  it("recovers the case by service_request_id instead of duplicating it", async () => {
    state.engine = engine(repository({ byRequest: { data: { id: CASE }, error: null } }))
    state.inviteExists = true
    const response = await POST(request(CANDIDATE))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.outcome).toBe("recovered")
    expect(state.createCalls).toBe(0)
    expect(state.issueCalls).toBe(0)
    expect(state.candidate?.onboarding_case_id).toBe(CASE)
  })

  it("recovers by the candidate fact when the idempotency column is absent", async () => {
    state.engine = engine(repository({ byFact: { data: { id: CASE }, error: null } }))
    state.inviteExists = true
    const response = await POST(request(CANDIDATE))
    expect((await response.json()).outcome).toBe("recovered")
    expect(state.createCalls).toBe(0)
  })

  it("issues the missing invite when recovery finds a case without one", async () => {
    state.engine = engine(repository({ byRequest: { data: { id: CASE }, error: null } }))
    state.inviteExists = false
    await POST(request(CANDIDATE))
    expect(state.issueCalls).toBe(1)
    expect(state.inviteIssuedAfterLink).toBe(true)
  })

  it("resolves a create race by reusing the winner's case", async () => {
    state.engine = engine(repository({ createRaced: true }))
    state.inviteExists = true
    const response = await POST(request(CANDIDATE))
    expect((await response.json()).outcome).toBe("recovered")
    expect(state.createCalls).toBe(1)
  })

  it("links the candidate only after the case exists", async () => {
    await POST(request(CANDIDATE))
    expect(state.candidate?.onboarding_case_id).toBe(CASE)
    expect(state.candidate?.stage).toBe("onboarding")
  })

  it("reports unavailable when hiring storage is not set up", async () => {
    state.candidatesMissing = true
    const response = await POST(request(CANDIDATE))
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe("HIRING_NOT_CONFIGURED")
  })
})
