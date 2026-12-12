import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  user: { id: "11111111-1111-4111-8111-111111111111" } as { id: string } | null,
  invite: null as null | { caseId: string; ownerId: string; language: "bg" | "ro" | "de" },
  caseRecord: {
    id: "22222222-2222-4222-8222-222222222222",
    owner_id: "11111111-1111-4111-8111-111111111111",
    title: "Welcome Desk · Ana · Berlin",
    conversation_locale: "bg",
    horizon_module: "unterlagen_erklaeren",
    organization_id: "33333333-3333-4333-8333-333333333333",
    institution: "Berlin",
  },
  checklist: { worker_language: "ro" },
  messages: [] as Array<Record<string, unknown>>,
  inserted: [] as Array<Record<string, unknown>>,
  messageError: null as null | { code: string; message: string },
  translate: vi.fn(),
  memberships: [{ organizationId: "33333333-3333-4333-8333-333333333333", role: "owner" }],
  rateAllowed: true,
}))

type Call = { table: string; method: string; args: unknown[] }
const calls: Call[] = []

function clientBuilder(table: string, writeEnabled: boolean) {
  const queryCalls: Call[] = []
  let inserted: Record<string, unknown> | null = null
  const chain = {
    select: (...args: unknown[]) => record("select", args),
    insert: (value: Record<string, unknown>) => {
      inserted = value
      state.inserted.push(value)
      return record("insert", [value])
    },
    eq: (...args: unknown[]) => record("eq", args),
    in: (...args: unknown[]) => record("in", args),
    order: (...args: unknown[]) => record("order", args),
    limit: (...args: unknown[]) => record("limit", args),
    maybeSingle: () => resolve(true),
    single: () => resolve(true),
    then: (onFulfilled: (value: { data?: unknown; error?: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(result(false)).then(onFulfilled, onRejected),
  }
  function record(method: string, args: unknown[]) {
    const call = { table, method, args }
    queryCalls.push(call)
    calls.push(call)
    return chain
  }
  function result(single: boolean) {
    if (table === "welcome_desk_site_messages" && state.messageError) {
      return { data: null, error: state.messageError }
    }
    if (writeEnabled && inserted) return { data: inserted, error: null }
    if (table === "cases") {
      if (!single) return { data: [state.caseRecord], error: null }
      const requestedId = queryCalls.find((call) => call.method === "eq" && call.args[0] === "id")?.args[1]
      const requestedOwner = queryCalls.find((call) => call.method === "eq" && call.args[0] === "owner_id")?.args[1]
      const owned = (!requestedId || requestedId === state.caseRecord.id) && (!requestedOwner || requestedOwner === state.user?.id)
      return { data: owned ? state.caseRecord : null, error: null }
    }
    if (table === "welcome_desk_checklist_items") return { data: single ? state.checklist : [state.checklist], error: null }
    if (table === "welcome_desk_site_messages") return { data: single ? state.messages[0] ?? null : state.messages, error: null }
    return { data: null, error: null }
  }
  function resolve(single: boolean) {
    const value = result(single)
    return Promise.resolve(value)
  }
  return chain
}

const userClient = {
  auth: { getUser: async () => ({ data: { user: state.user } }) },
  from: (table: string) => clientBuilder(table, false),
}
const adminClient = { from: (table: string) => clientBuilder(table, true) }

vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: state.rateAllowed }) }))
vi.mock("@/lib/rate-limit-durable", () => ({ checkRateLimitDurable: async () => ({ allowed: state.rateAllowed }) }))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => userClient }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => adminClient }))
vi.mock("@/lib/welcome-desk/invite-upload", () => ({ openInvite: async () => state.invite }))
vi.mock("@/lib/welcome-desk/translation", () => ({ translateSiteMessage: state.translate }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  loadWelcomeDeskMemberships: async () => state.memberships,
  authorizeWelcomeDeskCase: async (_supabase: unknown, userId: string, caseId: string) => {
    if (caseId !== state.caseRecord.id || !state.user || userId !== state.user.id) return { kind: "not_found" }
    return { kind: "allowed", caseRecord: state.caseRecord, role: "owner" }
  },
}))

import { GET, POST } from "./route"

const CASE = "22222222-2222-4222-8222-222222222222"
const OWNER = "11111111-1111-4111-8111-111111111111"
const TOKEN = "A".repeat(43)

function post(body: unknown) {
  return new Request("http://localhost/api/horizon/welcome-desk/messages", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("Welcome Desk Live Ops messages API", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    state.user = { id: OWNER }
    state.invite = { caseId: CASE, ownerId: OWNER, language: "bg" }
    state.caseRecord = {
      id: CASE,
      owner_id: OWNER,
      title: "Welcome Desk · Ana · Berlin",
      conversation_locale: "bg",
      horizon_module: "unterlagen_erklaeren",
      organization_id: "33333333-3333-4333-8333-333333333333",
      institution: "Berlin",
    }
    state.checklist = { worker_language: "ro" }
    state.messages = []
    state.inserted = []
    state.messageError = null
    state.memberships = [{ organizationId: "33333333-3333-4333-8333-333333333333", role: "owner" }]
    state.rateAllowed = true
    state.translate.mockImplementation(async (text: string, _source: string, target: string) => `${target}:${text}`)
  })

  it("requires a valid invite token for worker reads", async () => {
    state.invite = null
    const response = await GET(new Request("http://localhost/api/horizon/welcome-desk/messages", { headers: { "x-welcome-desk-invite": TOKEN } }))
    expect(response.status).toBe(404)
  })

  it("refuses an invite token in the query string", async () => {
    const response = await GET(new Request(`http://localhost/api/horizon/welcome-desk/messages?token=${TOKEN}`))
    expect(response.status).toBe(400)
  })

  it("stores one-tap worker pulses with owner, case and automatic German translation", async () => {
    const response = await POST(post({ token: TOKEN, text: "", statusTag: "issue" }))
    expect(response.status).toBe(201)
    expect(state.inserted[0]).toMatchObject({
      owner_id: OWNER,
      case_id: CASE,
      sender_role: "worker",
      status_tag: "issue",
      original_lang: "bg",
      original_text: "Проблем ⚠️",
      translated_text_de: "de:Проблем ⚠️",
      translated_text_worker: "Проблем ⚠️",
    })
  })

  it("translates German manager replies into the stored worker language", async () => {
    const response = await POST(post({ caseId: CASE, text: "Bitte warten Sie hier." }))
    expect(response.status).toBe(201)
    expect(state.inserted[0]).toMatchObject({
      owner_id: OWNER,
      case_id: CASE,
      sender_role: "manager",
      status_tag: null,
      original_lang: "de",
      original_text: "Bitte warten Sie hier.",
      translated_text_de: "Bitte warten Sie hier.",
      translated_text_worker: "ro:Bitte warten Sie hier.",
    })
  })

  it("does not allow a manager to message a case owned by another account", async () => {
    state.caseRecord = { ...state.caseRecord, id: "33333333-3333-4333-8333-333333333333" }
    const response = await POST(post({ caseId: CASE, text: "Hallo" }))
    expect(response.status).toBe(404)
    expect(state.inserted).toHaveLength(0)
  })

  it("rejects unauthenticated manager messages and invalid pulse tags", async () => {
    state.user = null
    expect((await POST(post({ caseId: CASE, text: "Hallo" }))).status).toBe(401)
    state.user = { id: OWNER }
    expect((await POST(post({ token: TOKEN, text: "", statusTag: "delete" }))).status).toBe(400)
    expect((await POST(post({ caseId: CASE, templateKey: "unknown", variables: {} }))).status).toBe(400)
    expect(state.inserted).toHaveLength(0)
  })

  it("uses built-in template translations locally without calling the translation provider", async () => {
    state.translate.mockClear()
    const response = await POST(post({
      caseId: CASE,
      templateKey: "welcome_first_day",
      variables: { name: " Ana ", site: " Berlin ", date: "Montag", time: "08:00", contact_person: "Lena" },
    }))
    expect(response.status).toBe(201)
    expect(state.inserted[0]).toMatchObject({
      sender_role: "manager",
      original_lang: "de",
      original_text: "Guten Tag, Ana! Wir erwarten Sie am Montag um 08:00 am Standort Berlin. Bei Fragen wenden Sie sich bitte an Lena.",
      translated_text_de: "Guten Tag, Ana! Wir erwarten Sie am Montag um 08:00 am Standort Berlin. Bei Fragen wenden Sie sich bitte an Lena.",
      translated_text_worker: "Bună ziua, Ana! Vă așteptăm pe Montag, la ora 08:00, la locația Berlin. Pentru întrebări, contactați Lena.",
    })
    expect(state.translate).not.toHaveBeenCalled()
  })

  it("rate limits template requests and fails when the message table is unavailable", async () => {
    state.rateAllowed = false
    const limited = await POST(post({ caseId: CASE, templateKey: "welcome_first_day", variables: {} }))
    expect(limited.status).toBe(429)
    state.rateAllowed = true
    state.messageError = { code: "PGRST205", message: "table not found" }
    const unavailable = await POST(post({
      caseId: CASE,
      templateKey: "welcome_first_day",
      variables: { name: "Ana", site: "Berlin", date: "Montag", time: "08:00", contact_person: "Lena" },
    }))
    expect(unavailable.status).toBe(503)
  })

  it("returns forbidden when the caller has no staff organization membership", async () => {
    state.memberships = []
    const response = await GET(new Request("http://localhost/api/horizon/welcome-desk/messages"))
    expect(response.status).toBe(403)
  })

  it("returns an explicit unavailable response before the migration is applied", async () => {
    state.messageError = { code: "PGRST205", message: "table not found" }
    const response = await GET(new Request("http://localhost/api/horizon/welcome-desk/messages"))
    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({ code: "SITE_MESSAGES_NOT_CONFIGURED" })
  })

  it("preserves the latest status pulse when a later worker message has no status tag", async () => {
    state.messages = [
      { case_id: CASE, status_tag: null, sender_role: "worker", original_text: "Am ajuns." },
      { case_id: CASE, status_tag: "on_site", sender_role: "worker", original_text: "La locație." },
    ]
    const response = await GET(new Request("http://localhost/api/horizon/welcome-desk/messages"))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.workers[0]).toMatchObject({
      caseId: CASE,
      statusTag: "on_site",
      latestSenderRole: "worker",
    })
  })
})
