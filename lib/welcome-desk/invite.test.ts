import { describe, expect, it } from "vitest"
import { createHash } from "node:crypto"
import {
  findCaseInvite,
  inviteExpiresAt,
  issueCaseInvite,
  isStoredInviteExpired,
  parseInviteIssuedAt,
  revokeCaseInvite,
  type FoundInvite,
  type IssuedInvite,
} from "./invite"
import { INVITE_TTL_MS } from "./pilot"

/**
 * An in-memory twin of the two tables the invite contract touches. It mimics the
 * exact Supabase query shapes used by `invite.ts`, so rotation, expiry and the
 * fact bridge are exercised without a database.
 */
type InviteRow = { case_id: string; owner_id: string; token_hash: string; issued_at: string; expires_at: string }
type FactRow = { id: string; case_id: string; owner_id: string; key: string; value: string; evidence: string | null; created_at: string }

const CASE = "33333333-3333-4333-8333-333333333333"
const OWNER = "11111111-1111-4111-8111-111111111111"

function hashOf(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

function makeStore(options: { invitesMissing?: boolean } = {}) {
  const state = {
    invites: new Map<string, InviteRow>(),
    facts: [] as FactRow[],
    factSeq: 0,
    invitesMissing: Boolean(options.invitesMissing),
  }
  const from = (table: string) => {
    let op: { kind: "select" | "update" | "insert" | "upsert"; payload?: Record<string, unknown> } = { kind: "select" }
    const filters: Array<[string, unknown]> = []
    let take = 1
    const matches = (row: Record<string, unknown>) => filters.every(([col, value]) => row[col] === value)
    const execute = (_single: boolean): { data?: unknown; error?: { code: string; message: string } | null } => {
      if (table === "welcome_desk_invites" && state.invitesMissing) {
        return { data: null, error: { code: "PGRST205", message: "Could not find the table public.welcome_desk_invites" } }
      }
      if (table === "welcome_desk_invites") {
        if (op.kind === "upsert" || op.kind === "insert") {
          const row = op.payload as unknown as InviteRow
          state.invites.set(row.case_id, row)
          return { data: null, error: null }
        }
        if (op.kind === "update") {
          const ids: string[] = []
          for (const row of state.invites.values()) {
            if (matches(row)) {
              Object.assign(row, op.payload)
              ids.push(row.case_id)
            }
          }
          return { data: ids.map((id) => ({ case_id: id })), error: null }
        }
        const rows = [...state.invites.values()].filter(matches)
        return { data: _single ? rows[0] ?? null : rows.slice(0, take), error: null }
      }
      if (table === "extracted_facts") {
        if (op.kind === "insert") {
          const row = op.payload as unknown as Omit<FactRow, "id" | "created_at"> & { created_at?: string }
          state.facts.push({ id: `f${++state.factSeq}`, created_at: row.created_at ?? new Date().toISOString(), ...row } as FactRow)
          return { data: null, error: null }
        }
        if (op.kind === "update") {
          const ids: string[] = []
          for (const row of state.facts) {
            if (matches(row as unknown as Record<string, unknown>)) {
              Object.assign(row, op.payload)
              ids.push(row.id)
            }
          }
          return { data: ids.map((id) => ({ id })), error: null }
        }
        const rows = state.facts.filter((row) => matches(row as unknown as Record<string, unknown>))
        return { data: _single ? rows[0] ?? null : rows.slice(0, take), error: null }
      }
      return { data: null, error: null }
    }
    const chain = {
      select: () => chain,
      update: (payload: Record<string, unknown>) => { op = { kind: "update", payload }; return chain },
      insert: (payload: Record<string, unknown>) => { op = { kind: "insert", payload }; return chain },
      upsert: (payload: Record<string, unknown>) => { op = { kind: "upsert", payload }; return chain },
      eq: (col: string, value: unknown) => { filters.push([col, value]); return chain },
      limit: (n: number) => { take = n; return chain },
      maybeSingle: () => Promise.resolve(execute(true)),
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(execute(false)).then(resolve, reject),
    }
    return chain
  }
  return { state, client: { from } as never }
}

function seedFact(store: ReturnType<typeof makeStore>, token: string, createdAt: string, evidence: string | null = null) {
  store.state.facts.push({
    id: `seed-${token.slice(0, 4)}`,
    case_id: CASE,
    owner_id: OWNER,
    key: "welcome_desk_invite_sha256",
    value: hashOf(token),
    evidence,
    created_at: createdAt,
  })
}

describe("invite issuance contract", () => {
  it("computes expiry from the issuance time, not the row creation time", () => {
    const issuedAt = "2026-11-01T00:00:00.000Z"
    expect(inviteExpiresAt(issuedAt)).toBe(new Date(Date.parse(issuedAt) + INVITE_TTL_MS).toISOString())
    expect(parseInviteIssuedAt(issuedAt)).toBe(issuedAt)
    expect(parseInviteIssuedAt("not-a-date")).toBeNull()
  })

  it("issues a token that resolves within its TTL", async () => {
    const store = makeStore()
    const issued = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE })
    expect(issued?.invitePath).toMatch(/^\/welcome-desk\/join\/[A-Za-z0-9_-]{43}$/)
    expect(store.state.invites.get(CASE)?.token_hash).toBe(hashOf(issued!.token))
    const found = await findCaseInvite(store.client, issued!.token, Date.now())
    expect(found).toEqual({ caseId: CASE, ownerId: OWNER })
  })

  it("rejects a token after its TTL", async () => {
    const store = makeStore()
    const issuedAt = new Date("2026-01-01T00:00:00.000Z")
    const issued = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE, now: issuedAt })
    const afterTtl = issuedAt.getTime() + INVITE_TTL_MS + 1
    expect(await findCaseInvite(store.client, issued!.token, afterTtl)).toBeNull()
    expect(await findCaseInvite(store.client, issued!.token, issuedAt.getTime() + 1000)).not.toBeNull()
  })

  it("renews an expired invite with a full fresh TTL", async () => {
    const store = makeStore()
    const old = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE, now: new Date("2026-01-01T00:00:00.000Z") })
    const renewalNow = new Date("2026-03-01T00:00:00.000Z")
    const renewed = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE, now: renewalNow })
    expect(await findCaseInvite(store.client, old!.token, renewalNow.getTime())).toBeNull()
    expect(await findCaseInvite(store.client, renewed!.token, renewalNow.getTime())).not.toBeNull()
    // The renewed token keeps the full TTL from the rotation time.
    expect(await findCaseInvite(store.client, renewed!.token, renewalNow.getTime() + INVITE_TTL_MS - 1000)).not.toBeNull()
    expect(await findCaseInvite(store.client, renewed!.token, renewalNow.getTime() + INVITE_TTL_MS + 1)).toBeNull()
  })

  it("invalidates the previous token as soon as it rotates", async () => {
    const store = makeStore()
    const first = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE })
    const second = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE })
    expect(first!.token).not.toBe(second!.token)
    expect(await findCaseInvite(store.client, first!.token)).toBeNull()
    expect(await findCaseInvite(store.client, second!.token)).not.toBeNull()
  })

  it("leaves exactly one valid token after concurrent rotations", async () => {
    const store = makeStore()
    const [a, b] = await Promise.all([
      issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE }),
      issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE }),
    ])
    const valid: IssuedInvite[] = []
    for (const candidate of [a, b]) {
      const found: FoundInvite | null = await findCaseInvite(store.client, candidate!.token)
      if (found) valid.push(candidate!)
    }
    expect(valid).toHaveLength(1)
  })
})

describe("invite fact bridge before the migration", () => {
  it("falls back to the fact row when the invite table is absent", async () => {
    const store = makeStore({ invitesMissing: true })
    const issued = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE })
    expect(issued).not.toBeNull()
    // The fallback reads the issuance time from `evidence`, not `created_at`.
    const fact = store.state.facts.find((row) => row.value === hashOf(issued!.token))
    expect(fact?.evidence).toBe(issued!.issuedAt)
    expect(await findCaseInvite(store.client, issued!.token, Date.now())).not.toBeNull()
  })

  it("does not let a stale fact revive an old token once the table exists", async () => {
    const store = makeStore()
    const legacyToken = "L".repeat(43)
    seedFact(store, legacyToken, "2026-11-01T00:00:00.000Z")
    // An authoritative row for the same case exists, so the old fact is a stale
    // bridge from before the rotation and must not resolve.
    store.state.invites.set(CASE, {
      case_id: CASE,
      owner_id: OWNER,
      token_hash: hashOf("N".repeat(43)),
      issued_at: new Date().toISOString(),
      expires_at: inviteExpiresAt(new Date().toISOString()),
    })
    expect(await findCaseInvite(store.client, legacyToken, Date.now())).toBeNull()
  })

  it("keeps a pre-migration link working when no rotation has happened yet", async () => {
    const store = makeStore()
    const legacyToken = "M".repeat(43)
    seedFact(store, legacyToken, new Date().toISOString())
    expect(await findCaseInvite(store.client, legacyToken, Date.now())).not.toBeNull()
  })
})

describe("expires_at is the single expiry source (audit L12) and revocation (audit L3)", () => {
  it("honours expires_at over issued_at", () => {
    const now = Date.parse("2026-12-01T00:00:00.000Z")
    expect(isStoredInviteExpired({ issued_at: "2026-11-30T00:00:00.000Z", expires_at: "2026-11-30T12:00:00.000Z" }, now)).toBe(true)
    expect(isStoredInviteExpired({ issued_at: "2026-11-30T00:00:00.000Z", expires_at: "2026-12-02T00:00:00.000Z" }, now)).toBe(false)
    expect(isStoredInviteExpired({ issued_at: "2026-11-30T00:00:00.000Z", expires_at: null }, now)).toBe(false)
  })

  it("does not mirror the hash into extracted_facts once the table exists", async () => {
    const store = makeStore()
    await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE })
    expect(store.state.facts).toHaveLength(0)
  })

  it("a revoked link stops resolving at once", async () => {
    const store = makeStore()
    const issued = await issueCaseInvite(store.client, { ownerId: OWNER, caseId: CASE })
    expect(await findCaseInvite(store.client, issued!.token)).toEqual({ caseId: CASE, ownerId: OWNER })
    expect(await revokeCaseInvite(store.client, { caseId: CASE })).toBe(true)
    expect(await findCaseInvite(store.client, issued!.token)).toBeNull()
  })
})
