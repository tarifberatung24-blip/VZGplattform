import "server-only"

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const VERSION = "v1"

function keyring(): { activeId: string; keys: Map<string, Buffer> } {
  const raw = process.env.HORIZON_AI_CREDENTIAL_KEYRING
  const activeId = process.env.HORIZON_AI_CREDENTIAL_ACTIVE_KEY_ID?.trim()
  if (!raw || !activeId) throw new Error("AI_CREDENTIAL_ENCRYPTION_NOT_CONFIGURED")
  let parsed: Record<string, string>
  try { parsed = JSON.parse(raw) as Record<string, string> } catch { throw new Error("AI_CREDENTIAL_KEYRING_INVALID") }
  const keys = new Map<string, Buffer>()
  for (const [id, encoded] of Object.entries(parsed)) {
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(id) || typeof encoded !== "string") throw new Error("AI_CREDENTIAL_KEYRING_INVALID")
    const key = Buffer.from(encoded, "base64")
    if (key.length !== 32) throw new Error("AI_CREDENTIAL_KEY_LENGTH_INVALID")
    keys.set(id, key)
  }
  if (!keys.has(activeId)) throw new Error("AI_CREDENTIAL_ACTIVE_KEY_MISSING")
  return { activeId, keys }
}

export function sealAiCredential(plaintext: string): string {
  if (!plaintext || plaintext.length > 8192) throw new Error("AI_CREDENTIAL_INVALID")
  const { activeId, keys } = keyring()
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", keys.get(activeId)!, iv)
  cipher.setAAD(Buffer.from(`${VERSION}.${activeId}`, "utf8"))
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  return [VERSION, activeId, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".")
}

export function openAiCredential(envelope: string): string {
  const [version, keyId, ivText, tagText, ciphertextText, extra] = envelope.split(".")
  if (extra !== undefined || version !== VERSION || !keyId || !ivText || !tagText || !ciphertextText) throw new Error("AI_CREDENTIAL_ENVELOPE_INVALID")
  const { keys } = keyring()
  const key = keys.get(keyId)
  if (!key) throw new Error("AI_CREDENTIAL_DECRYPTION_KEY_UNAVAILABLE")
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivText, "base64url"))
  decipher.setAAD(Buffer.from(`${version}.${keyId}`, "utf8"))
  decipher.setAuthTag(Buffer.from(tagText, "base64url"))
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8")
}

export function credentialFingerprint(plaintext: string): string {
  // Non-reversible display hint only; never use as an authentication token.
  return `••••${plaintext.slice(-4)}`
}
