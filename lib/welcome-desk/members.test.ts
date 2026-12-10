import { describe, expect, it } from "vitest"
import { callerRoleIn, isAssignableMemberRole, mayManageMembers, normalizeMemberEmail, planMemberRemoval } from "./members"

describe("team management rules", () => {
  it("only owner and admin manage the team", () => {
    expect(mayManageMembers("owner")).toBe(true)
    expect(mayManageMembers("admin")).toBe(true)
    for (const role of ["member", "worker", null, undefined, "guest"]) expect(mayManageMembers(role)).toBe(false)
  })

  it("never assigns owner", () => {
    expect(isAssignableMemberRole("owner")).toBe(false)
    expect(isAssignableMemberRole("worker")).toBe(true)
  })

  it("fails closed on unreadable memberships", () => {
    expect(callerRoleIn(null, "org")).toBeNull()
  })

  it("normalizes e-mails", () => {
    expect(normalizeMemberEmail(" A@B.DE ")).toBe("a@b.de")
    expect(normalizeMemberEmail("nope")).toBeNull()
  })

  it("guards the last owner", () => {
    const roster = [{ user_id: "o", role: "owner" }, { user_id: "w", role: "worker" }]
    expect(planMemberRemoval({ callerRole: "owner", targetUserId: "o", roster })).toEqual({ ok: false, code: "LAST_OWNER" })
    expect(planMemberRemoval({ callerRole: "owner", targetUserId: "w", roster })).toEqual({ ok: true })
    expect(planMemberRemoval({ callerRole: "admin", targetUserId: "o", roster })).toEqual({ ok: false, code: "MEMBER_MANAGEMENT_FORBIDDEN" })
    expect(planMemberRemoval({ callerRole: "owner", targetUserId: "x", roster })).toEqual({ ok: false, code: "MEMBER_NOT_FOUND" })
  })
})
