import { describe, expect, it } from "vitest"
import {
  canAccessWelcomeDeskCase,
  mayPerformWelcomeDeskAction,
  resolveWelcomeDeskOrganization,
} from "./access"

const caseRecord = {
  id: "case-a",
  owner_id: "owner-a",
  title: "Welcome Desk · Worker · Berlin",
  conversation_locale: "de",
  horizon_module: "unterlagen_erklaeren",
  organization_id: "org-a",
}

describe("Welcome Desk organization access", () => {
  it("maps owner/admin/member to agency case access and restricts hiring to owner/admin", () => {
    expect(mayPerformWelcomeDeskAction("owner", "case")).toBe(true)
    expect(mayPerformWelcomeDeskAction("admin", "case")).toBe(true)
    expect(mayPerformWelcomeDeskAction("member", "case")).toBe(true)
    expect(mayPerformWelcomeDeskAction("worker", "case")).toBe(false)
    expect(mayPerformWelcomeDeskAction("owner", "hiring")).toBe(true)
    expect(mayPerformWelcomeDeskAction("admin", "hiring")).toBe(true)
    expect(mayPerformWelcomeDeskAction("member", "hiring")).toBe(false)
    expect(mayPerformWelcomeDeskAction("worker", "hiring")).toBe(false)
  })

  it("requires a staff membership and an explicit choice when the user has several agencies", () => {
    expect(resolveWelcomeDeskOrganization({ requestedId: null, memberships: null })).toMatchObject({
      organizationId: null,
      error: "AGENCY_ACCESS_REQUIRED",
    })
    expect(resolveWelcomeDeskOrganization({
      requestedId: null,
      memberships: [{ organizationId: "org-a", role: "owner" }],
    })).toMatchObject({ organizationId: "org-a", error: null })
    expect(resolveWelcomeDeskOrganization({
      requestedId: null,
      memberships: [
        { organizationId: "org-a", role: "owner" },
        { organizationId: "org-b", role: "member" },
      ],
    })).toMatchObject({ organizationId: null, error: "ORGANIZATION_REQUIRED" })
  })

  it("allows same-organization staff and the private case owner, but denies cross-org and worker access", () => {
    const membership = (role: string, organizationId = "org-a") => [{ organizationId, role }]
    expect(canAccessWelcomeDeskCase({
      userId: "hr-a",
      caseRecord,
      memberships: membership("member"),
      action: "case",
    })).toBe(true)
    expect(canAccessWelcomeDeskCase({
      userId: "hr-b",
      caseRecord,
      memberships: membership("admin", "org-b"),
      action: "case",
    })).toBe(false)
    expect(canAccessWelcomeDeskCase({
      userId: "worker-a",
      caseRecord,
      memberships: membership("worker"),
      action: "case",
    })).toBe(false)
    expect(canAccessWelcomeDeskCase({
      userId: "owner-a",
      caseRecord: { ...caseRecord, organization_id: null },
      memberships: [],
      action: "case",
    })).toBe(true)
    expect(canAccessWelcomeDeskCase({
      userId: "hr-a",
      caseRecord: { ...caseRecord, title: "Other case" },
      memberships: membership("owner"),
      action: "case",
    })).toBe(false)
  })
})

describe("payroll_handoff action", () => {
  it("is limited to owner and admin", () => {
    expect(mayPerformWelcomeDeskAction("owner", "payroll_handoff")).toBe(true)
    expect(mayPerformWelcomeDeskAction("admin", "payroll_handoff")).toBe(true)
    expect(mayPerformWelcomeDeskAction("member", "payroll_handoff")).toBe(false)
    expect(mayPerformWelcomeDeskAction("worker", "payroll_handoff")).toBe(false)
  })

  it("uses the cases.module marker when present, so renaming the title cannot change the scope (audit L8)", () => {
    const base = { userId: "hr-a", memberships: [{ organizationId: "org-a", role: "member" }], action: "case" as const }
    expect(canAccessWelcomeDeskCase({ ...base, caseRecord: { ...caseRecord, title: "renamed", module: "welcome_desk" } })).toBe(true)
    expect(canAccessWelcomeDeskCase({ ...base, caseRecord: { ...caseRecord, module: "general" } })).toBe(false)
    expect(canAccessWelcomeDeskCase({ ...base, caseRecord: { ...caseRecord, title: "renamed" } })).toBe(false)
  })
})
