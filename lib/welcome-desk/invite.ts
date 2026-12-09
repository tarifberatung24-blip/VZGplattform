import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/office/supabase/database"
import {
  INVITE_TTL_MS,
  WELCOME_DESK_INVITE_FACT,
  createInviteToken,
  hashInviteToken,
  isInviteExpired,
  isInviteToken,
} from "./pilot"

/**
 * The Welcome Desk invite contract.
 *
 * An invite is one row in `welcome_desk_invites`, keyed by case, carrying only
 * the SHA-256 hash of the token. `issued_at` is the rotation time and is
 * separate from `created_at`, so renewing a link always grants the full TTL and
 * the previous hash stops resolving at once.
 *
 * `extracted_facts` is kept as a write-through bridge for the window before the
 * migration is applied: the same hash and `issued_at` are mirrored there, and a
 * lookup falls back to the fact row only when the new table is absent. When the
 * table exists it is authoritative, so a stale fact can never revive an old
 * token after rotation.
 */

type InviteDb = SupabaseClient<Database>

export type IssuedInvite = {
  token: string
  hash: string
  issuedAt: string
  expiresAt: string
  invitePath: string
}

export type FoundInvite = { caseId: string; ownerId: string }

type DbError = { code?: string | null; message?: string | null } | null

function isMissingTable(error: DbError): boolean {
  if (!error) return false
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")
}

export function inviteExpiresAt(issuedAt: string | number): string {
  const issued = typeof issuedAt === "number" ? issuedAt : Date.parse(issuedAt)
  if (Number.isNaN(issued)) throw new Error("invalid invite issue time")
  return new Date(issued + INVITE_TTL_MS).toISOString()
}

/** Reads an issuance timestamp written into the fact `evidence` bridge. */
export function parseInviteIssuedAt(value: string | null | undefined): string | null {
  if (!value) return null
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString()
}

/**
 * Writes the new hash (and its issuance time) into the legacy fact row so a
 * deployment that lands before the migration still gets full-TTL rotation.
 * Best effort: the invite table stays authoritative when it exists.
 */
async function mirrorInviteFact(
  client: InviteDb,
  input: { ownerId: string; caseId: string },
  hash: string,
  issuedAt: string,
): Promise<boolean> {
  const updated = await client
    .from("extracted_facts")
    .update({ value: hash, evidence: issuedAt })
    .eq("owner_id", input.ownerId)
    .eq("case_id", input.caseId)
    .eq("key", WELCOME_DESK_INVITE_FACT)
    .select("id")
  if (!updated.error && updated.data && updated.data.length > 0) return true

  const inserted = await client.from("extracted_facts").insert({
    owner_id: input.ownerId,
    case_id: input.caseId,
    key: WELCOME_DESK_INVITE_FACT,
    value: hash,
    evidence: issuedAt,
    source_type: "user",
    critical: false,
  })
  return !inserted.error
}

/**
 * Issues a fresh token for a case, replacing any previous one. One row per case
 * (primary key `case_id`) means concurrent rotations converge on a single valid
 * hash: the last write wins and every other token stops resolving.
 */
export async function issueCaseInvite(
  client: InviteDb,
  input: { ownerId: string; caseId: string; now?: Date },
): Promise<IssuedInvite | null> {
  const issuedAt = (input.now ?? new Date()).toISOString()
  const expiresAt = inviteExpiresAt(issuedAt)
  const invite = createInviteToken()

  const stored = await client.from("welcome_desk_invites").upsert(
    {
      case_id: input.caseId,
      owner_id: input.ownerId,
      token_hash: invite.hash,
      issued_at: issuedAt,
      expires_at: expiresAt,
    },
    { onConflict: "case_id" },
  )
  const tableMissing = isMissingTable(stored.error)
  if (stored.error && !tableMissing) return null

  // The fact bridge is written only while the invite table is absent (audit L12);
  // once the table exists it is the single source and nothing is mirrored.
  if (tableMissing && !(await mirrorInviteFact(client, input, invite.hash, issuedAt))) return null

  return {
    token: invite.token,
    hash: invite.hash,
    issuedAt,
    expiresAt,
    invitePath: `/welcome-desk/join/${invite.token}`,
  }
}

async function legacyInvite(
  client: InviteDb,
  hash: string,
  now: number,
  guardAgainstRotation: boolean,
): Promise<FoundInvite | null> {
  const fact = await client
    .from("extracted_facts")
    .select("case_id, owner_id, created_at, evidence")
    .eq("key", WELCOME_DESK_INVITE_FACT)
    .eq("value", hash)
    .limit(1)
    .maybeSingle()
  if (fact.error || !fact.data?.case_id || !fact.data.owner_id) return null

  if (guardAgainstRotation) {
    // A row for this case means the new table already holds the live hash, so a
    // matching fact is a stale bridge from before the rotation and must not
    // resolve.
    const current = await client
      .from("welcome_desk_invites")
      .select("case_id")
      .eq("case_id", fact.data.case_id)
      .maybeSingle()
    if (current.error && !isMissingTable(current.error)) return null
    if (current.data) return null
  }

  const issuedAt = parseInviteIssuedAt(fact.data.evidence) ?? fact.data.created_at
  if (isInviteExpired(issuedAt, now)) return null
  return { caseId: fact.data.case_id, ownerId: fact.data.owner_id }
}

/**
 * True when the case already has a stored invite (table row, or the legacy fact
 * before the migration). Used by recovery so a retry does not rotate a link the
 * owner may already have copied.
 */
export async function caseInviteExists(
  client: InviteDb,
  input: { ownerId: string; caseId: string },
): Promise<boolean> {
  const stored = await client
    .from("welcome_desk_invites")
    .select("case_id")
    .eq("case_id", input.caseId)
    .maybeSingle()
  if (!stored.error) return Boolean(stored.data)
  if (!isMissingTable(stored.error)) return false

  const fact = await client
    .from("extracted_facts")
    .select("id")
    .eq("owner_id", input.ownerId)
    .eq("case_id", input.caseId)
    .eq("key", WELCOME_DESK_INVITE_FACT)
    .limit(1)
    .maybeSingle()
  return Boolean(fact.data)
}

/**
 * `expires_at` is the single source of expiry (audit L12): it is what revocation
 * moves, so honouring only `issued_at` would keep a revoked link alive. A row
 * without `expires_at` falls back to issuance time plus the TTL.
 */
export function isStoredInviteExpired(row: { issued_at: string | null; expires_at?: string | null }, now = Date.now()): boolean {
  if (row.expires_at) {
    const expires = Date.parse(row.expires_at)
    return Number.isNaN(expires) || now >= expires
  }
  return isInviteExpired(row.issued_at, now)
}

/**
 * Revokes the worker link of a case at once (audit L3) by moving `expires_at` to
 * now. The row is kept so the audit trail still shows that a link existed; issuing
 * a new invite later replaces it with a fresh hash and TTL.
 */
export async function revokeCaseInvite(
  client: InviteDb,
  input: { caseId: string; now?: Date },
): Promise<boolean> {
  const revoked = await client
    .from("welcome_desk_invites")
    .update({ expires_at: (input.now ?? new Date()).toISOString() })
    .eq("case_id", input.caseId)
    .select("case_id")
  return !revoked.error
}

/**
 * Resolves a token to its case owner, enforcing expiry. The table is preferred;
 * the fact bridge is read only when the new table is absent, or when the table
 * has no row for the token's case yet (pre-migration links).
 */
export async function findCaseInvite(
  client: InviteDb,
  token: string,
  now = Date.now(),
): Promise<FoundInvite | null> {
  if (!isInviteToken(token)) return null
  const hash = hashInviteToken(token)

  const stored = await client
    .from("welcome_desk_invites")
    .select("case_id, owner_id, issued_at, expires_at")
    .eq("token_hash", hash)
    .maybeSingle()
  if (stored.error && !isMissingTable(stored.error)) return null

  if (!stored.error) {
    if (stored.data) {
      if (!stored.data.case_id || !stored.data.owner_id) return null
      if (isStoredInviteExpired(stored.data, now)) return null
      return { caseId: stored.data.case_id, ownerId: stored.data.owner_id }
    }
    return legacyInvite(client, hash, now, true)
  }
  return legacyInvite(client, hash, now, false)
}
