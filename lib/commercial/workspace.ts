/**
 * HORIZON workspace model.
 *
 * One account, two kinds of workspace. A workspace is a scope that owns data and
 * carries an owner and (on higher tiers) members. This module defines the shapes
 * and the access rules; it is not a second account system — an account is still a
 * Supabase `auth.users` row, and every workspace references it by id.
 *
 * Two boundaries are structural:
 *
 * 1. **Personal is exactly one per account.** `personal` workspaces are derived,
 *    not stored: `personalWorkspace(ownerId)` returns the single personal scope.
 *    A second personal workspace cannot be expressed.
 * 2. **A member never sees another tenant's data.** `canAccessWorkspace` is the
 *    only entry point, and it returns false unless the actor is the owner or a
 *    member with a role that grants the action. There is no "admin sees all"
 *    branch, because that is where cross-tenant leaks come from.
 *
 * Multiple businesses are supported: an owner may hold several `business`
 * workspaces, bounded by the plan's `business_workspaces` entitlement, which is
 * checked elsewhere — this module does not enforce limits.
 */

import type { Locale } from "@/lib/i18n/dictionaries"

export const WORKSPACE_KINDS = ["personal", "business"] as const
export type WorkspaceKind = (typeof WORKSPACE_KINDS)[number]

export function isWorkspaceKind(value: unknown): value is WorkspaceKind {
  return typeof value === "string" && (WORKSPACE_KINDS as readonly string[]).includes(value)
}

/** Roles within a workspace. `owner` is derived from `ownerId`, never stored as a member. */
export const WORKSPACE_ROLES = ["owner", "admin", "member", "viewer"] as const
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number]

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === "string" && (WORKSPACE_ROLES as readonly string[]).includes(value)
}

/** Actions a role may perform. Closed list. */
export const WORKSPACE_ACTIONS = [
  "view",
  "create_case",
  "upload_document",
  "run_agent",
  "manage_members",
  "manage_billing",
] as const
export type WorkspaceAction = (typeof WORKSPACE_ACTIONS)[number]

export function isWorkspaceAction(value: unknown): value is WorkspaceAction {
  return typeof value === "string" && (WORKSPACE_ACTIONS as readonly string[]).includes(value)
}

/** What each non-owner role may do. The owner may do everything. */
const ROLE_GRANTS: Record<Exclude<WorkspaceRole, "owner">, readonly WorkspaceAction[]> = {
  admin: ["view", "create_case", "upload_document", "run_agent", "manage_members"],
  member: ["view", "create_case", "upload_document", "run_agent"],
  viewer: ["view"],
}

export type Workspace = {
  id: string
  kind: WorkspaceKind
  name: string
  /** The account that owns the workspace. Personal workspaces have exactly one. */
  ownerId: string
  locale: Locale
}

export type WorkspaceMember = {
  workspaceId: string
  userId: string
  role: Exclude<WorkspaceRole, "owner">
}

/**
 * The single personal workspace for an account. Derived, so no second personal
 * workspace can exist for the same owner.
 */
export function personalWorkspace(ownerId: string, locale: Locale = "bg"): Workspace {
  return { id: `personal:${ownerId}`, kind: "personal", name: "HORIZON ONE", ownerId, locale }
}

/** The role a user holds in a workspace, or `null` when they hold none. */
export function roleOf(workspace: Workspace, members: readonly WorkspaceMember[], userId: string): WorkspaceRole | null {
  if (workspace.ownerId === userId) return "owner"
  return members.find((member) => member.workspaceId === workspace.id && member.userId === userId)?.role ?? null
}

/**
 * Whether `userId` may perform `action` in `workspace`.
 *
 * Fails closed: an unknown user, an unknown action or a missing membership all
 * return false. The owner short-circuit is checked first, so it is the only
 * role-independent grant.
 */
export function canAccessWorkspace(
  workspace: Workspace,
  members: readonly WorkspaceMember[],
  userId: string,
  action: WorkspaceAction,
): boolean {
  if (!isWorkspaceAction(action)) return false
  const role = roleOf(workspace, members, userId)
  if (role === null) return false
  if (role === "owner") return true
  return ROLE_GRANTS[role].includes(action)
}

/**
 * The workspaces a user may see at all: the ones they own, plus the ones they
 * are a member of. Deterministic order — personal first, then by id.
 */
export function workspacesForUser(
  workspaces: readonly Workspace[],
  members: readonly WorkspaceMember[],
  userId: string,
): Workspace[] {
  const visible = workspaces.filter((workspace) => roleOf(workspace, members, userId) !== null)
  return [...visible].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "personal" ? -1 : 1
    return a.id.localeCompare(b.id)
  })
}

/** The business workspaces an owner holds. Used to show the workspace switcher. */
export function businessWorkspacesForOwner(workspaces: readonly Workspace[], ownerId: string): Workspace[] {
  return workspaces
    .filter((workspace) => workspace.kind === "business" && workspace.ownerId === ownerId)
    .sort((a, b) => a.id.localeCompare(b.id))
}
