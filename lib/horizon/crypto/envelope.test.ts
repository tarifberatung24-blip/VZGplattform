import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { openSecret, resolveSecretKeyRing, sealSecret, secretFingerprint } from "./envelope"

/**
 * The shared secret envelope. Everything that stores a credential goes through it,
 * so these are the properties that must hold for every secret in the system.
 */

const SERVICE_KEY = "service-role-key-used-only-to-derive-the-fallback-vault-key"
const EXPLICIT_RING = JSON.stringify({ k1: Buffer.alloc(32, 7).toString("base64") })

describe("secret envelope", () => {
  it("round-trips a secret through the derived fallback key", () => {
    const ring = resolveSecretKeyRing({ SUPABASE_SECRET_KEY: SERVICE_KEY })
    const sealed = sealSecret("hunter2-smtp-password", ring)
    expect(sealed).not.toContain("hunter2")
    expect(openSecret(sealed, ring)).toBe("hunter2-smtp-password")
  })

  it("round-trips through an explicit connector keyring", () => {
    const ring = resolveSecretKeyRing({
      HORIZON_CONNECTOR_KEYRING: EXPLICIT_RING,
      HORIZON_CONNECTOR_ACTIVE_KEY_ID: "k1",
    })
    const sealed = sealSecret("explicit-secret", ring)
    expect(sealed.startsWith("v1.k1.")).toBe(true)
    expect(openSecret(sealed, ring)).toBe("explicit-secret")
  })

  it("prefers the connector keyring over the AI keyring", () => {
    const aiRing = JSON.stringify({ ai1: Buffer.alloc(32, 1).toString("base64") })
    const ring = resolveSecretKeyRing({
      HORIZON_CONNECTOR_KEYRING: EXPLICIT_RING,
      HORIZON_CONNECTOR_ACTIVE_KEY_ID: "k1",
      HORIZON_AI_CREDENTIAL_KEYRING: aiRing,
      HORIZON_AI_CREDENTIAL_ACTIVE_KEY_ID: "ai1",
    })
    expect(ring.activeId).toBe("k1")
  })

  it("rejects a tampered ciphertext", () => {
    const ring = resolveSecretKeyRing({ SUPABASE_SECRET_KEY: SERVICE_KEY })
    const sealed = sealSecret("original", ring)
    const parts = sealed.split(".")
    // Flip a character in the ciphertext segment.
    parts[4] = (parts[4][0] === "A" ? "B" : "A") + parts[4].slice(1)
    expect(() => openSecret(parts.join("."), ring)).toThrow()
  })

  it("rejects a malformed envelope", () => {
    const ring = resolveSecretKeyRing({ SUPABASE_SECRET_KEY: SERVICE_KEY })
    expect(() => openSecret("not-an-envelope", ring)).toThrow("ENVELOPE_INVALID")
    expect(() => openSecret("v2.a.b.c.d", ring)).toThrow("ENVELOPE_INVALID")
  })

  it("fails when no key material is available at all", () => {
    expect(() => resolveSecretKeyRing({})).toThrow("ENCRYPTION_NOT_CONFIGURED")
  })

  it("cannot decrypt with a different key", () => {
    const a = resolveSecretKeyRing({ HORIZON_CONNECTOR_KEYRING: EXPLICIT_RING, HORIZON_CONNECTOR_ACTIVE_KEY_ID: "k1" })
    const otherRing = JSON.stringify({ k9: Buffer.alloc(32, 9).toString("base64") })
    const b = resolveSecretKeyRing({ HORIZON_CONNECTOR_KEYRING: otherRing, HORIZON_CONNECTOR_ACTIVE_KEY_ID: "k9" })
    const sealed = sealSecret("secret", a)
    expect(() => openSecret(sealed, b)).toThrow()
  })

  it("shows only a short tail as a fingerprint", () => {
    expect(secretFingerprint("abcdefgh")).toBe("••••efgh")
    expect(secretFingerprint("abcdefgh")).not.toContain("abcd")
  })

  it("refuses an empty or oversized secret", () => {
    const ring = resolveSecretKeyRing({ SUPABASE_SECRET_KEY: SERVICE_KEY })
    expect(() => sealSecret("", ring)).toThrow("SECRET_INVALID")
    expect(() => sealSecret("x".repeat(8193), ring)).toThrow("SECRET_INVALID")
  })
})
