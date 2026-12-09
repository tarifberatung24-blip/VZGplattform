import "server-only"

import { createClient } from "@/lib/supabase/server"
import {
  canAccessWelcomeDeskCase,
  type WelcomeDeskAction,
  type WelcomeDeskCaseAccess,
  type WelcomeDeskMembership,
} from "./access"
import { withModuleColumn } from "./case-module"

export type WelcomeDeskSupabaseClient = Awaited<ReturnType<typeof createClient>>

export async function loadWelcomeDeskMemberships(
  supabase: WelcomeDeskSupabaseClient,
  userId: string,
): Promise<WelcomeDeskMembership[] | null> {
  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", userId)
  if (error) return null

  return (data ?? [])
    .filter((row) => typeof row.organization_id === "string")
    .map((row) => ({ organizationId: row.organization_id, role: row.role }))
}

export type WelcomeDeskCaseAuthorization =
  | { kind: "allowed"; caseRecord: WelcomeDeskCaseAccess; role: string | null }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "unavailable" }

export async function authorizeWelcomeDeskCase(
  supabase: WelcomeDeskSupabaseClient,
  userId: string,
  caseId: string,
  action: WelcomeDeskAction = "case",
): Promise<WelcomeDeskCaseAuthorization> {
  const { data, error } = await withModuleColumn<WelcomeDeskCaseAccess>((hasModule) =>
    supabase
      .from("cases")
      .select(hasModule
        ? "id, owner_id, title, conversation_locale, horizon_module, organization_id, module"
        : "id, owner_id, title, conversation_locale, horizon_module, organization_id")
      .eq("id", caseId)
      .maybeSingle() as unknown as PromiseLike<{ data: WelcomeDeskCaseAccess | null; error: { code?: string | null; message?: string | null } | null }>,
  )
  if (error) return { kind: "unavailable" }
  if (!data) return { kind: "not_found" }

  const caseRecord: WelcomeDeskCaseAccess = data
  if (caseRecord.organization_id === null && caseRecord.owner_id === userId) {
    return canAccessWelcomeDeskCase({ userId, caseRecord, memberships: [], action })
      ? { kind: "allowed", caseRecord, role: null }
      : { kind: "not_found" }
  }

  const memberships = await loadWelcomeDeskMemberships(supabase, userId)
  if (memberships === null) return { kind: "unavailable" }
  if (!canAccessWelcomeDeskCase({ userId, caseRecord, memberships, action })) {
    return { kind: "forbidden" }
  }
  const role = memberships.find((row) => row.organizationId === caseRecord.organization_id)?.role ?? null
  return { kind: "allowed", caseRecord, role }
}
