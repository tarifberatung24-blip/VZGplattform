import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import {
  SES_LABEL,
  buildSimpleSignatureEvidence,
  canMarkReadyToSend,
  canRevoke,
  effectiveStatus,
  mandatePurposeLine,
  parseDrawnSignature,
  revocationRecord,
  withMandatePurpose,
} from "./mvp"

const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex")

function pngDataUrl(): string {
  const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01])
  return `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`
}

describe("simple electronic signature", () => {
  it("accepts a small PNG drawing and records name, time, IP and user agent", () => {
    const drawn = parseDrawnSignature(pngDataUrl(), sha)
    expect(drawn).not.toBeNull()
    const evidence = buildSimpleSignatureEvidence({
      name: "  Anna   Petrova ",
      imageSha256: drawn!.sha256,
      signedAt: new Date("2026-11-17T08:30:00.000Z"),
      ip: "203.0.113.10",
      userAgent: "TestBrowser",
    })
    expect(evidence).toMatchObject({
      method: "simple_electronic",
      label: SES_LABEL,
      name: "Anna Petrova",
      ip: "203.0.113.10",
      userAgent: "TestBrowser",
      signedAt: "2026-11-17T08:30:00.000Z",
    })
    expect(evidence?.label).toMatch(/keine qualifizierte/)
  })

  it("rejects a drawing that is not a PNG and a name that is too short", () => {
    expect(parseDrawnSignature("data:image/jpeg;base64,aaaa", sha)).toBeNull()
    expect(parseDrawnSignature("data:image/png;base64," + Buffer.from("not-a-png").toString("base64"), sha)).toBeNull()
    const drawn = parseDrawnSignature(pngDataUrl(), sha)!
    expect(buildSimpleSignatureEvidence({
      name: "A",
      imageSha256: drawn.sha256,
      signedAt: new Date(),
      ip: null,
      userAgent: "",
    })).toBeNull()
  })
})

describe("mandate purpose", () => {
  it("appends the German purpose under the locked text", () => {
    const text = withMandatePurpose("Der Text bleibt.", "tarifwechsel")
    expect(text.startsWith("Der Text bleibt.")).toBe(true)
    expect(text).toContain(mandatePurposeLine("tarifwechsel"))
  })
})

describe("revoke and ready to send", () => {
  it("revokes only a signed document and logs the actor", () => {
    expect(canRevoke("signed")).toBe(true)
    expect(canRevoke("draft")).toBe(false)
    expect(canRevoke("revoked")).toBe(false)
    expect(canRevoke("expired")).toBe(false)
    const record = revocationRecord({
      documentId: "doc-1",
      ownerId: "owner-1",
      actorId: "advisor-1",
      at: new Date("2026-11-17T09:00:00.000Z"),
    })
    expect(record).toEqual({
      eventType: "revoked",
      documentId: "doc-1",
      ownerId: "owner-1",
      actorId: "advisor-1",
      at: "2026-11-17T09:00:00.000Z",
    })
  })

  it("marks ready to send only when a signed document has a provider and has not been sent", () => {
    expect(canMarkReadyToSend({ status: "signed", providerName: "Stadtwerke", sendStatus: "not_sent" })).toBe(true)
    expect(canMarkReadyToSend({ status: "draft", providerName: "Stadtwerke", sendStatus: "not_sent" })).toBe(false)
    expect(canMarkReadyToSend({ status: "signed", providerName: "  ", sendStatus: "not_sent" })).toBe(false)
    expect(canMarkReadyToSend({ status: "signed", providerName: "Stadtwerke", sendStatus: "ready_to_send" })).toBe(false)
    expect(canMarkReadyToSend({ status: "expired", providerName: "Stadtwerke", sendStatus: "not_sent" })).toBe(false)
  })

  it("treats a passed expiry date as expired without changing a revocation", () => {
    expect(effectiveStatus({ status: "signed", expiryDate: "01.01.2026" }, new Date("2026-11-17T12:00:00.000Z"))).toBe("expired")
    expect(effectiveStatus({ status: "signed", expiryDate: "31.12.2026" }, new Date("2026-11-17T12:00:00.000Z"))).toBe("signed")
    expect(effectiveStatus({ status: "revoked", expiryDate: "01.01.2020" }, new Date("2026-11-17T12:00:00.000Z"))).toBe("revoked")
    expect(effectiveStatus({ status: "draft", expiryDate: null })).toBe("draft")
  })
})
