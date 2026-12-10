import { describe, expect, it } from "vitest"
import { agencyHref, agencyViewDecision, resolveAgencyAccess } from "./workspace-access"

const ORG = "11111111-1111-4111-8111-111111111111"

describe("agency workspace gating", () => {
  it("gives no agency workspace without a membership", () => {
    expect(resolveAgencyAccess([])).toEqual({ kind: "none" })
    expect(agencyHref("none")).toBeNull()
  })

  it("fails closed when memberships cannot be read", () => {
    expect(resolveAgencyAccess(null)).toEqual({ kind: "none" })
  })

  it("ignores unknown roles", () => {
    expect(resolveAgencyAccess([{ organizationId: ORG, role: "guest" }])).toEqual({ kind: "none" })
  })

  it("opens the worker view for a worker the company added", () => {
    const access = resolveAgencyAccess([{ organizationId: ORG, role: "worker" }])
    expect(access).toEqual({ kind: "worker", organizationId: ORG })
    expect(agencyHref(access.kind)).toBe("/dashboard?view=agentur")
    expect(agencyViewDecision(access, "de")).toEqual({ kind: "render", organizationId: ORG })
  })

  it("keeps the Welcome Desk for staff roles", () => {
    for (const role of ["owner", "admin", "member"]) {
      const access = resolveAgencyAccess([{ organizationId: ORG, role }])
      expect(access.kind).toBe("staff")
      expect(agencyHref(access.kind)).toBe("/welcome-desk/standort")
      expect(agencyViewDecision(access, "bg")).toEqual({ kind: "redirect", to: "/bg/welcome-desk/standort" })
    }
  })

  it("prefers the staff role when a person holds both", () => {
    expect(resolveAgencyAccess([
      { organizationId: "w", role: "worker" },
      { organizationId: ORG, role: "admin" },
    ])).toEqual({ kind: "staff", organizationId: ORG })
  })

  it("sends a non-member who opens the worker view back to the personal dashboard", () => {
    expect(agencyViewDecision({ kind: "none" }, "de")).toEqual({ kind: "redirect", to: "/de/dashboard" })
  })
})
