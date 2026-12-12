import { beforeEach, describe, expect, it, vi } from "vitest"

type QueryCall = { table: string; source: "user" | "admin"; method: string; args: unknown[] }
const calls: QueryCall[] = []
let query: (table: string, source: "user" | "admin") => { data?: unknown; error?: unknown } = () => ({ data: null, error: null })

function builder(table: string, source: "user" | "admin") {
  const chain = {
    select: (...args: unknown[]) => record("select", args),
    eq: (...args: unknown[]) => record("eq", args),
    order: (...args: unknown[]) => record("order", args),
    maybeSingle: () => record("maybeSingle", []),
    then: (onFulfilled: (value: { data?: unknown; error?: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(query(table, source)).then(onFulfilled, onRejected),
  }
  function record(method: string, args: unknown[]) {
    const call = { table, source, method, args }
    calls.push(call)
    return chain
  }
  return chain
}

const USER = "11111111-1111-4111-8111-111111111111"
const CASE = "22222222-2222-4222-8222-222222222222"
const getUser = vi.fn()
const createSignedUrl = vi.fn()
const caseAccess = vi.hoisted(() => ({ allowed: true }))
const adminConfig = vi.hoisted(() => ({ enabled: true }))
const admin = {
  from: (table: string) => builder(table, "admin"),
  storage: {
    from: () => ({ createSignedUrl }),
  },
}
const client = { auth: { getUser }, from: (table: string) => builder(table, "user") }

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client }))
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => adminConfig.enabled ? admin : null }))
vi.mock("@/lib/welcome-desk/server-access", () => ({
  authorizeWelcomeDeskCase: async (_supabase: unknown, userId: string, caseId: string) =>
    caseAccess.allowed && userId === USER && caseId === CASE
      ? {
          kind: "allowed",
          caseRecord: {
            id: CASE,
            owner_id: USER,
            title: "Welcome Desk · Worker · Berlin",
            conversation_locale: "de",
            horizon_module: "unterlagen_erklaeren",
            organization_id: null,
          },
          role: null,
        }
      : { kind: "not_found" },
}))

import { GET } from "./route"

const context = { params: Promise.resolve({ caseId: CASE }) }

describe("Welcome Desk employee document links", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    caseAccess.allowed = true
    adminConfig.enabled = true
    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    createSignedUrl.mockImplementation((_path: string, _ttl: number, options?: { download?: boolean }) => ({
      data: { signedUrl: options?.download ? "https://storage.test/download" : "https://storage.test/view" },
      error: null,
    }))
    query = (table, source) => {
      if (table === "source_documents") {
        return {
          data: [{
            id: "doc-id",
            path: `${USER}/${CASE}/passport.pdf`,
            mime: "application/pdf",
            created_at: "2026-12-04T10:00:00Z",
            size_bytes: 4096,
            sha256: "abcdef1234567890",
            status: "UPLOADED",
          }],
        }
      }
      if (table === "extracted_facts" && source === "admin") {
        return { data: [{ value: "welcome-desk-art9-v1|2026-12-04T09:00:00.000Z" }] }
      }
      if (table === "audit_events" && source === "admin") {
        return {
          data: [{
            created_at: "2026-12-04T10:00:00.000Z",
            metadata: {
              document_id: "doc-id",
              step: "krankenkasse",
              via: "welcome_desk_invite",
              actor_type: "worker_invite",
              invite_token_hash: "sensitive-hash",
            },
          }],
        }
      }
      return { data: [] }
    }
  })

  it("requires authentication and verifies the case belongs to the caller before signing documents", async () => {
    expect((await GET(new Request("http://localhost"), {
      params: Promise.resolve({ caseId: "invalid" }),
    })).status).toBe(400)
    expect(getUser).not.toHaveBeenCalled()

    getUser.mockResolvedValue({ data: { user: null } })
    expect((await GET(new Request("http://localhost"), context)).status).toBe(401)
    expect(createSignedUrl).not.toHaveBeenCalled()

    getUser.mockResolvedValue({ data: { user: { id: USER } } })
    caseAccess.allowed = false
    expect((await GET(new Request("http://localhost"), context)).status).toBe(404)
    expect(createSignedUrl).not.toHaveBeenCalled()
  })

  it("returns short-lived view and download URLs only for the owned case", async () => {
    const response = await GET(new Request("http://localhost"), context)
    expect(response.status).toBe(200)
    expect(calls).toContainEqual({ table: "source_documents", source: "user", method: "eq", args: ["owner_id", USER] })
    expect(calls).toContainEqual({ table: "source_documents", source: "user", method: "eq", args: ["case_id", CASE] })
    expect(createSignedUrl).toHaveBeenNthCalledWith(1, `${USER}/${CASE}/passport.pdf`, 300)
    expect(createSignedUrl).toHaveBeenNthCalledWith(2, `${USER}/${CASE}/passport.pdf`, 300, { download: true })
    const body = await response.json()
    expect(body).toMatchObject({
      documents: [{
        id: "doc-id",
        name: "passport.pdf",
        viewUrl: "https://storage.test/view",
        downloadUrl: "https://storage.test/download",
        evidence: {
          documentId: "doc-id",
          step: "krankenkasse",
          uploadedBy: "worker_invite",
          sha256Short: "abcdef123456",
          sizeBytes: 4096,
          consent: {
            required: true,
            givenAt: "2026-12-04T09:00:00.000Z",
            version: "welcome-desk-art9-v1",
          },
          status: "UPLOADED",
        },
      }],
    })
    expect(JSON.stringify(body)).not.toContain("sensitive-hash")
    expect(JSON.stringify(body)).not.toContain("invite_token_hash")
    expect(calls).toContainEqual({
      table: "audit_events",
      source: "user",
      method: "eq",
      args: ["case_id", CASE],
    })
    expect(calls).toContainEqual({
      table: "audit_events",
      source: "admin",
      method: "eq",
      args: ["case_id", CASE],
    })
  })

  it("reports missing admin storage configuration after case authorization", async () => {
    adminConfig.enabled = false
    const response = await GET(new Request("http://localhost"), context)
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ code: "WELCOME_DESK_STORAGE_UNAVAILABLE" })
    expect(calls).toContainEqual({
      table: "source_documents",
      source: "user",
      method: "eq",
      args: ["case_id", CASE],
    })
  })
})
