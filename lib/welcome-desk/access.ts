export const WELCOME_DESK_TITLE_PREFIX = "Welcome Desk ·"

export function isWelcomeDeskTitle(title: unknown): boolean {
  return typeof title === "string" && title.startsWith(WELCOME_DESK_TITLE_PREFIX)
}

export type WelcomeDeskOrganizationRole = "owner" | "admin" | "member" | "worker"
/** `payroll_handoff` is the human release of a payroll-ready case (owner/admin only). */
export type WelcomeDeskAction = "case" | "hiring" | "payroll_handoff"

export type WelcomeDeskMembership = {
  organizationId: string
  role: string
}

export type WelcomeDeskCaseAccess = {
  id: string
  owner_id: string
  title: string
  conversation_locale: string | null
  horizon_module: string | null
  organization_id: string | null
  /** `cases.module` once migration 20261209171000 is applied; absent before that. */
  module?: string | null
}

/** Organization roles map to Company Owner, HR Manager, and HR Operator; workers are excluded. */
export function isWelcomeDeskStaffRole(role: string): role is Exclude<WelcomeDeskOrganizationRole, "worker"> {
  return role === "owner" || role === "admin" || role === "member"
}

export function mayPerformWelcomeDeskAction(role: string, action: WelcomeDeskAction): boolean {
  if (action === "case") return isWelcomeDeskStaffRole(role)
  return role === "owner" || role === "admin"
}

export function resolveWelcomeDeskOrganization(input: {
  requestedId: string | null
  memberships: readonly WelcomeDeskMembership[] | null
}): { organizationId: string | null; error: "AGENCY_ACCESS_REQUIRED" | "NOT_A_MEMBER" | "ORGANIZATION_REQUIRED" | null } {
  if (input.memberships === null) return { organizationId: null, error: "AGENCY_ACCESS_REQUIRED" }
  const staff = input.memberships.filter((membership) => isWelcomeDeskStaffRole(membership.role))

  if (input.requestedId) {
    const membership = staff.find((row) => row.organizationId === input.requestedId)
    if (!membership) return { organizationId: null, error: "NOT_A_MEMBER" }
    return mayPerformWelcomeDeskAction(membership.role, "case")
      ? { organizationId: input.requestedId, error: null }
      : { organizationId: null, error: "AGENCY_ACCESS_REQUIRED" }
  }

  if (staff.length === 0) return { organizationId: null, error: "AGENCY_ACCESS_REQUIRED" }
  if (staff.length === 1) return { organizationId: staff[0].organizationId, error: null }
  return { organizationId: null, error: "ORGANIZATION_REQUIRED" }
}

export function canAccessWelcomeDeskCase(input: {
  userId: string
  caseRecord: WelcomeDeskCaseAccess
  memberships: readonly WelcomeDeskMembership[]
  action: WelcomeDeskAction
}): boolean {
  const { caseRecord } = input
  const inScope = typeof caseRecord.module === "string"
    ? caseRecord.module === "welcome_desk"
    : isWelcomeDeskTitle(caseRecord.title)
  if (caseRecord.horizon_module !== "unterlagen_erklaeren" || !inScope) {
    return false
  }

  if (caseRecord.organization_id === null) {
    return input.action === "case" && caseRecord.owner_id === input.userId
  }

  const membership = input.memberships.find((row) => row.organizationId === caseRecord.organization_id)
  return Boolean(membership && mayPerformWelcomeDeskAction(membership.role, input.action))
}
