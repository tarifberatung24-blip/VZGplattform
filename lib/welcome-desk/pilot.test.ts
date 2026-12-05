import { describe, expect, it } from "vitest"
import {
  ART9_CONSENT_VERSION,
  art9ConsentGiven,
  createInviteToken,
  gateWelcomeDeskQuestion,
  hashInviteToken,
  isInviteExpired,
  isInviteToken,
  resolveOrganizationShare,
  stepNeedsArt9,
} from "./pilot"

const ORG = "33333333-3333-4333-8333-333333333333"
const OTHER = "44444444-4444-4444-8444-444444444444"

describe("organization share", () => {
  it("fails closed when agency membership cannot be loaded", () => {
    expect(resolveOrganizationShare({ requestedId: ORG, memberships: null })).toEqual({
      organizationId: null,
      error: "AGENCY_ACCESS_REQUIRED",
    })
  })

  it("uses the only membership when the caller does not name one", () => {
    expect(resolveOrganizationShare({
      requestedId: null,
      memberships: [{ organizationId: ORG, role: "owner" }],
    })).toEqual({ organizationId: ORG, error: null })
  })

  it("refuses an organization the caller does not belong to", () => {
    expect(resolveOrganizationShare({
      requestedId: OTHER,
      memberships: [{ organizationId: ORG, role: "admin" }],
    }).error).toBe("NOT_A_MEMBER")
  })

  it("requires a choice when the caller belongs to several agencies", () => {
    expect(resolveOrganizationShare({
      requestedId: null,
      memberships: [
        { organizationId: ORG, role: "owner" },
        { organizationId: OTHER, role: "member" },
      ],
    })).toEqual({ organizationId: null, error: "ORGANIZATION_REQUIRED" })
  })
})

describe("worker invite token", () => {
  it("issues a 43-character token and stores only its hash", () => {
    const issued = createInviteToken()
    expect(isInviteToken(issued.token)).toBe(true)
    expect(issued.hash).toBe(hashInviteToken(issued.token))
    expect(issued.hash).not.toBe(issued.token)
    expect(isInviteToken("short")).toBe(false)
  })

  it("expires a link after 30 days and rejects an unreadable date", () => {
    const now = Date.parse("2026-11-17T00:00:00.000Z")
    expect(isInviteExpired("2026-11-01T00:00:00.000Z", now)).toBe(false)
    expect(isInviteExpired("2026-10-01T00:00:00.000Z", now)).toBe(true)
    expect(isInviteExpired("not-a-date", now)).toBe(true)
    expect(isInviteExpired(null, now)).toBe(false)
  })
})

describe("Art. 9 gate", () => {
  it("requires an explicit yes only for Krankenkasse", () => {
    expect(stepNeedsArt9("krankenkasse")).toBe(true)
    expect(stepNeedsArt9("anmeldung")).toBe(false)
    expect(art9ConsentGiven("yes")).toBe(true)
    expect(art9ConsentGiven("true")).toBe(false)
    expect(art9ConsentGiven(true)).toBe(false)
  })
})

describe("welcome desk assistant gate", () => {
  it("leaves other cases untouched", () => {
    expect(gateWelcomeDeskQuestion({
      title: "Steuererklaerung",
      question: "Welche Steuerklasse soll ich wählen?",
      language: "de",
    }).apply).toBe(false)
  })

  it("refuses tax advice and carries the worker-language disclosure", () => {
    const gate = gateWelcomeDeskQuestion({
      title: "Welcome Desk · Ana · Site",
      question: "Welche Steuerklasse soll ich wählen?",
      language: "ro",
    })
    expect(gate.apply).toBe(true)
    if (!gate.apply || gate.allow) throw new Error("expected a refusal")
    expect(gate.outcome).toBe("refer")
    expect(gate.disclosure).toMatch(/inteligență artificială/)
    expect(gate.text).toContain(gate.disclosure)
    expect(gate.text).toContain("Lohnsteuerhilfeverein")
  })

  it("allows an administrative question and names the topic", () => {
    const gate = gateWelcomeDeskQuestion({
      title: "Welcome Desk · Ana · Site",
      question: "Wie melde ich meinen Wohnsitz an?",
      language: "de",
    })
    expect(gate).toMatchObject({ apply: true, allow: true, topic: "anmeldung" })
  })
})

describe("consent version", () => {
  it("is a stable identifier", () => {
    expect(ART9_CONSENT_VERSION).toBe("welcome-desk-art9-v1")
  })
})
