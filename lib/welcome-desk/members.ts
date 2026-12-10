import type { WelcomeDeskMembership } from "./access"

/** Roles an owner/admin may give from the team screen. Owners are never created here. */
export const ASSIGNABLE_MEMBER_ROLES = ["worker", "member", "admin"] as const
export type AssignableMemberRole = (typeof ASSIGNABLE_MEMBER_ROLES)[number]

export function isAssignableMemberRole(value: unknown): value is AssignableMemberRole {
  return typeof value === "string" && (ASSIGNABLE_MEMBER_ROLES as readonly string[]).includes(value)
}

/** Only an organization's owner or admin manages its team. */
export function mayManageMembers(role: string | null | undefined): boolean {
  return role === "owner" || role === "admin"
}

/** The caller's role in one organization, or null. Fails closed on unreadable memberships. */
export function callerRoleIn(memberships: readonly WelcomeDeskMembership[] | null, organizationId: string): string | null {
  return memberships?.find((membership) => membership.organizationId === organizationId)?.role ?? null
}

export function normalizeMemberEmail(value: unknown): string | null {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  if (email.length < 3 || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
  return email
}

export type RemovalDecision =
  | { ok: true }
  | { ok: false; code: "MEMBER_NOT_FOUND" | "MEMBER_MANAGEMENT_FORBIDDEN" | "LAST_OWNER" }

/**
 * Whether the caller may remove `targetUserId` from the roster. Mirrors the
 * database (delete policy + last-owner trigger) so the screen gets a clear
 * answer: an admin cannot remove an owner, and the last owner always stays,
 * including when the last owner tries to remove themselves.
 */
export function planMemberRemoval(input: {
  callerRole: string | null
  targetUserId: string
  roster: ReadonlyArray<{ user_id: string; role: string }>
}): RemovalDecision {
  if (!mayManageMembers(input.callerRole)) return { ok: false, code: "MEMBER_MANAGEMENT_FORBIDDEN" }
  const target = input.roster.find((row) => row.user_id === input.targetUserId)
  if (!target) return { ok: false, code: "MEMBER_NOT_FOUND" }
  if (target.role === "owner") {
    if (input.callerRole !== "owner") return { ok: false, code: "MEMBER_MANAGEMENT_FORBIDDEN" }
    const owners = input.roster.filter((row) => row.role === "owner").length
    if (owners <= 1) return { ok: false, code: "LAST_OWNER" }
  }
  return { ok: true }
}

/** PostgREST/Postgres codes for "function does not exist yet" (migration not applied). */
export function isMissingFunctionError(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === "PGRST202" || error?.code === "42883"
}
