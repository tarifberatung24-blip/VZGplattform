import { describe, expect, it } from "vitest"
import {
  businessWorkspacesForOwner,
  canAccessWorkspace,
  personalWorkspace,
  roleOf,
  workspacesForUser,
  type Workspace,
  type WorkspaceMember,
} from "./workspace"

/**
 * Workspace access must fail closed and must never expose one tenant to another.
 * These tests pin that: an unknown user sees nothing, a viewer cannot act, and a
 * member of one workspace has no role in another.
 */

const personal: Workspace = personalWorkspace("owner-1")
const businessA: Workspace = { id: "ws-a", kind: "business", name: "A GmbH", ownerId: "owner-1", locale: "de" }
const businessB: Workspace = { id: "ws-b", kind: "business", name: "B GmbH", ownerId: "owner-2", locale: "de" }
const members: WorkspaceMember[] = [
  { workspaceId: "ws-a", userId: "member-1", role: "member" },
  { workspaceId: "ws-a", userId: "viewer-1", role: "viewer" },
  { workspaceId: "ws-b", userId: "member-1", role: "member" },
]

describe("personalWorkspace", () => {
  it("derives one personal workspace per account", () => {
    expect(personalWorkspace("owner-1").id).toBe("personal:owner-1")
    expect(personalWorkspace("owner-1").kind).toBe("personal")
  })
})

describe("roleOf", () => {
  it("returns owner for the owner", () => {
    expect(roleOf(businessA, members, "owner-1")).toBe("owner")
  })

  it("returns the stored role for a member", () => {
    expect(roleOf(businessA, members, "member-1")).toBe("member")
    expect(roleOf(businessA, members, "viewer-1")).toBe("viewer")
  })

  it("returns null for a non-member", () => {
    expect(roleOf(businessA, members, "stranger")).toBeNull()
  })
})

describe("canAccessWorkspace", () => {
  it("lets the owner do everything", () => {
    for (const action of ["view", "create_case", "upload_document", "run_agent", "manage_members", "manage_billing"] as const) {
      expect(canAccessWorkspace(businessA, members, "owner-1", action)).toBe(true)
    }
  })

  it("lets a member act but not manage members or billing", () => {
    expect(canAccessWorkspace(businessA, members, "member-1", "create_case")).toBe(true)
    expect(canAccessWorkspace(businessA, members, "member-1", "manage_members")).toBe(false)
    expect(canAccessWorkspace(businessA, members, "member-1", "manage_billing")).toBe(false)
  })

  it("lets a viewer only view", () => {
    expect(canAccessWorkspace(businessA, members, "viewer-1", "view")).toBe(true)
    expect(canAccessWorkspace(businessA, members, "viewer-1", "create_case")).toBe(false)
  })

  it("denies a stranger entirely", () => {
    expect(canAccessWorkspace(businessA, members, "stranger", "view")).toBe(false)
  })

  it("does not leak one workspace's membership into another", () => {
    // member-1 is a member of ws-a, not of a workspace owned by owner-2.
    expect(canAccessWorkspace(businessB, members, "stranger", "view")).toBe(false)
    expect(roleOf(businessB, members, "viewer-1")).toBeNull()
  })
})

describe("workspacesForUser", () => {
  it("returns owned and member workspaces, personal first", () => {
    const visible = workspacesForUser([personal, businessA, businessB], members, "owner-1")
    expect(visible.map((workspace) => workspace.id)).toEqual(["personal:owner-1", "ws-a"])
  })

  it("returns only member workspaces for a member", () => {
    const visible = workspacesForUser([personal, businessA, businessB], members, "member-1")
    expect(visible.map((workspace) => workspace.id)).toEqual(["ws-a", "ws-b"])
  })

  it("returns nothing for a stranger", () => {
    expect(workspacesForUser([personal, businessA, businessB], members, "stranger")).toEqual([])
  })
})

describe("businessWorkspacesForOwner", () => {
  it("returns only the owner's business workspaces", () => {
    expect(businessWorkspacesForOwner([personal, businessA, businessB], "owner-1").map((workspace) => workspace.id)).toEqual(["ws-a"])
  })
})
