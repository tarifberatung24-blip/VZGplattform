import "server-only"

import { createClient } from "@/lib/supabase/server"
import { loadWelcomeDeskMemberships, type WelcomeDeskSupabaseClient } from "./server-access"
import { mayPerformWelcomeDeskAction } from "./access"

export type CandidateRecord = {
  id: string
  owner_id: string
  organization_id: string | null
  name: string
  role: string
  site: string
  language: "bg" | "ro" | "de"
  contact: string
  stage: "new" | "screening" | "offer" | "hired" | "onboarding"
  onboarding_case_id: string | null
}

export type CandidateAuthorization =
  | { kind: "allowed"; candidate: CandidateRecord; organizationId: string; role: string }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "unavailable" }

const CANDIDATE_FIELDS =
  "id, owner_id, organization_id, name, role, site, language, contact, stage, onboarding_case_id"

export async function authorizeCandidateHiringAccess(
  supabase: WelcomeDeskSupabaseClient,
  userId: string,
  candidateId: string,
): Promise<CandidateAuthorization> {
  const memberships = await loadWelcomeDeskMemberships(supabase, userId)
  if (memberships === null) return { kind: "unavailable" }
  const hiringOrgs = memberships.filter((m) => mayPerformWelcomeDeskAction(m.role, "hiring"))
  if (hiringOrgs.length === 0) return { kind: "forbidden" }

  const { data, error } = await supabase
    .from("welcome_desk_hiring_candidates")
    .select(CANDIDATE_FIELDS)
    .eq("id", candidateId)
    .in("organization_id", hiringOrgs.map((m) => m.organizationId))
    .maybeSingle()

  if (error) return { kind: "unavailable" }
  if (!data?.organization_id) return { kind: "not_found" }

  const role = hiringOrgs.find((m) => m.organizationId === data.organization_id)?.role ?? "admin"
  return {
    kind: "allowed",
    candidate: data as CandidateRecord,
    organizationId: data.organization_id,
    role,
  }
}
