import type { OrganizationRole } from "@/lib/office/supabase/database"

export type { OrganizationRole }

/**
 * Membership roles, mirrored from the CHECK constraint in
 * supabase/migrations/20261112090000_horizon_organizations_rls.sql.
 * The migration contract test keeps both lists identical.
 */
export const ORGANIZATION_ROLES = ["owner", "admin", "member", "worker"] as const satisfies readonly OrganizationRole[]

/** Roles that may READ cases a member explicitly shared with the organization. */
export const ORGANIZATION_CASE_READER_ROLES = ["owner", "admin", "member"] as const satisfies readonly OrganizationRole[]

/** Roles that may READ the audit trail of shared cases. */
export const ORGANIZATION_AUDIT_READER_ROLES = ["owner", "admin"] as const satisfies readonly OrganizationRole[]

/** Roles that may manage the roster (admins cannot create or touch owners). */
export const ORGANIZATION_MEMBER_MANAGER_ROLES = ["owner", "admin"] as const satisfies readonly OrganizationRole[]

/** Prefix of the random pseudonym stored on audit events of a deleted user. */
export const AUDIT_ACTOR_PSEUDONYM_PATTERN = /^deleted-user-[0-9a-f]{32}$/

/** Session flag the retention job must set before it may delete audit events. */
export const AUDIT_RETENTION_PURGE_SETTING = "horizon.audit_retention_purge"

export const isOrganizationRole = (value: unknown): value is OrganizationRole =>
  typeof value === "string" && (ORGANIZATION_ROLES as readonly string[]).includes(value)

/**
 * Sharing is opt-in and decided once, when the case is created. A case is
 * private (`null`) unless its owner explicitly picks an organization they
 * belong to; there is no later "share" or "unshare" update.
 */
export type CaseSharing = { organizationId: string | null }
