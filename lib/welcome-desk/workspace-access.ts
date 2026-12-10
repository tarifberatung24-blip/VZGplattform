import { isWelcomeDeskStaffRole, type WelcomeDeskMembership } from "./access"

/**
 * Which "Agency" workspace, if any, the signed-in person may open.
 *
 * - `staff`: owner/admin/member of an organization. Opens the Welcome Desk.
 * - `worker`: a worker the organization added. Opens the worker view of the
 *   dashboard (`/dashboard?view=agentur`): own tariff contracts, letters and
 *   the next step per letter.
 * - `none`: no membership. Only the personal workspace exists.
 *
 * Memberships come from `organization_members`, which only the organization's
 * owner/admin can write (RLS). Nobody can grant themselves access here.
 * An unreadable membership list (`null`) fails closed.
 */
export type AgencyAccess =
  | { kind: "none" }
  | { kind: "worker"; organizationId: string }
  | { kind: "staff"; organizationId: string }

export function resolveAgencyAccess(memberships: readonly WelcomeDeskMembership[] | null): AgencyAccess {
  if (!memberships || memberships.length === 0) return { kind: "none" }
  const staff = memberships.find((membership) => isWelcomeDeskStaffRole(membership.role))
  if (staff) return { kind: "staff", organizationId: staff.organizationId }
  const worker = memberships.find((membership) => membership.role === "worker")
  if (worker) return { kind: "worker", organizationId: worker.organizationId }
  return { kind: "none" }
}

export const AGENCY_VIEW = "agentur"

/** The unlocalized target of the "Agency" tab, or null when the tab must not be shown. */
export function agencyHref(kind: AgencyAccess["kind"]): string | null {
  if (kind === "staff") return "/welcome-desk/standort"
  if (kind === "worker") return `/dashboard?view=${AGENCY_VIEW}`
  return null
}

/**
 * Server decision for `/dashboard?view=agentur`: render the worker view only for
 * a worker; send staff to their Welcome Desk and everyone else back to the
 * personal dashboard.
 */
export function agencyViewDecision(access: AgencyAccess, locale: string):
  | { kind: "render"; organizationId: string }
  | { kind: "redirect"; to: string } {
  if (access.kind === "worker") return { kind: "render", organizationId: access.organizationId }
  if (access.kind === "staff") return { kind: "redirect", to: `/${locale}/welcome-desk/standort` }
  return { kind: "redirect", to: `/${locale}/dashboard` }
}
