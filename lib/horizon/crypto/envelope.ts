import "server-only"

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto"

/**
 * The one AES-256-GCM envelope every server-side secret is stored in: AI provider
 * keys, connector credentials, mail passwords. One implementation so a secret
 * cannot be sealed with weaker parameters than another.
 *
 * The key material is never in the database and never in this module. It comes
 * from a keyring resolved at call time, and the envelope records which key sealed
 * it, so a key can be rotated by adding a new one and re-sealing — old rows stay
 * readable because their key id is still in the ring.
 */

const VERSION = "v1"

export type SecretKeyRing = { activeId: string; keys: Map<string, Buffer> }

function parseKeyRing(raw: string): Map<string, Buffer> {
  let parsed: Record<string, string>
  try {
    parsed = JSON.parse(raw) as Record<string, string>
  } catch {
    throw new Error("KEYRING_INVALID")
  }
  const keys = new Map<string, Buffer>()
  for (const [id, encoded] of Object.entries(parsed)) {
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(id) || typeof encoded !== "string") throw new Error("KEYRING_INVALID")
    const key = Buffer.from(encoded, "base64")
    if (key.length !== 32) throw new Error("KEY_LENGTH_INVALID")
    keys.set(id, key)
  }
  return keys
}

/** The fixed label the derived fallback key is bound to, so it is domain-separated. */
const DERIVED_INFO = "horizon-secret-envelope-v1"
const DERIVED_SALT = "horizon-envelope-salt"
const DERIVED_ID = "derived-supabase"

/**
 * The keyring, resolved from the environment in a deliberate order:
 *
 *  1. `HORIZON_CONNECTOR_KEYRING` — an explicit, dedicated vault key;
 *  2. `HORIZON_AI_CREDENTIAL_KEYRING` — the pre-existing AI credential vault;
 *  3. a key derived (HKDF-SHA256) from `SUPABASE_SECRET_KEY`.
 *
 * Step 3 exists so the console works on a deployment where no vault key was ever
 * set: the service-role key is already a server-only secret of comparable
 * sensitivity, and deriving from it means the owner can configure a connector
 * without first creating and installing another secret. It is a fallback, not the
 * preferred path — set `HORIZON_CONNECTOR_KEYRING` to decouple the two.
 */
export function resolveSecretKeyRing(env: Record<string, string | undefined> = process.env): SecretKeyRing {
  const keys = new Map<string, Buffer>()

  const explicit = env.HORIZON_CONNECTOR_KEYRING?.trim()
  const aiRing = env.HORIZON_AI_CREDENTIAL_KEYRING?.trim()
  const source = explicit || aiRing
  const sourceIsExplicit = Boolean(explicit)

  if (source) {
    for (const [id, key] of parseKeyRing(source)) keys.set(id, key)
  }

  const serviceKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY
  if (serviceKey) {
    const derived = Buffer.from(hkdfSync("sha256", serviceKey, DERIVED_SALT, DERIVED_INFO, 32))
    keys.set(DERIVED_ID, derived)
  }

  if (keys.size === 0) throw new Error("ENCRYPTION_NOT_CONFIGURED")

  const explicitActive = env.HORIZON_CONNECTOR_ACTIVE_KEY_ID?.trim()
  const aiActive = env.HORIZON_AI_CREDENTIAL_ACTIVE_KEY_ID?.trim()
  const preferredActive = explicitActive || (sourceIsExplicit ? undefined : aiActive)
  const activeId = preferredActive ?? (sourceIsExplicit ? [...keys.keys()][0] : aiActive ?? DERIVED_ID)

  if (!keys.has(activeId)) throw new Error("ACTIVE_KEY_MISSING")
  return { activeId, keys }
}

/** Seals plaintext into `v1.<keyId>.<iv>.<tag>.<ciphertext>` (all base64url). */
export function sealSecret(plaintext: string, ring: SecretKeyRing): string {
  if (!plaintext || plaintext.length > 8192) throw new Error("SECRET_INVALID")
  const key = ring.keys.get(ring.activeId)
  if (!key) throw new Error("ACTIVE_KEY_MISSING")
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  cipher.setAAD(Buffer.from(`${VERSION}.${ring.activeId}`, "utf8"))
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  return [VERSION, ring.activeId, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".")
}

/** Opens an envelope sealed by `sealSecret`. Throws if it was tampered with or the key is gone. */
export function openSecret(envelope: string, ring: SecretKeyRing): string {
  const [version, keyId, ivText, tagText, ciphertextText, extra] = envelope.split(".")
  if (extra !== undefined || version !== VERSION || !keyId || !ivText || !tagText || !ciphertextText) {
    throw new Error("ENVELOPE_INVALID")
  }
  const key = ring.keys.get(keyId)
  if (!key) throw new Error("DECRYPTION_KEY_UNAVAILABLE")
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivText, "base64url"))
  decipher.setAAD(Buffer.from(`${version}.${keyId}`, "utf8"))
  decipher.setAuthTag(Buffer.from(tagText, "base64url"))
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8")
}

/** A non-reversible display hint. Never use as a token. */
export function secretFingerprint(plaintext: string): string {
  return `••••${plaintext.slice(-4)}`
}
