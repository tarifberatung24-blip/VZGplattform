import "server-only"
import type { User } from "@supabase/supabase-js"
import { isOnboardingServiceId } from "@/lib/navigation/service-catalog"
import { createClient } from "@/lib/supabase/server"
import { resolveOnboardingStep, type OnboardingStep } from "./state"

/** A missing additive column (migration not applied yet) is treated as no selection. */
function isMissingColumn(error: { code?: string | null } | null): boolean {
  return error?.code === "42703" || error?.code === "PGRST204"
}

/**
 * Reads the persisted onboarding step for the authenticated user.
 *
 * Any state that cannot be read resolves to the first step rather than the
 * dashboard, so a failed read re-runs onboarding instead of silently skipping it.
 */
export async function readOnboardingStep(): Promise<{ user: User | null; step: OnboardingStep }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { user: null, step: resolveOnboardingStep(null) }

  const { data } = await supabase
    .from("profiles")
    .select("onboarding_step")
    .eq("id", user.id)
    .maybeSingle()

  return { user, step: resolveOnboardingStep(data?.onboarding_step) }
}

export type OnboardingSelection = {
  servicePriorities: string[]
  serviceNeedText: string
}

/** Owner-scoped read of the stored service priorities and free-text need. */
export async function readOnboardingSelection(userId: string): Promise<OnboardingSelection> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("profiles")
    .select("service_priorities,service_need_text")
    .eq("id", userId)
    .maybeSingle()
  if (error && isMissingColumn(error)) return { servicePriorities: [], serviceNeedText: "" }
  const priorities = Array.isArray(data?.service_priorities)
    ? (data.service_priorities as unknown[]).filter(isOnboardingServiceId).slice(0, 4)
    : []
  return {
    servicePriorities: [...new Set(priorities)],
    serviceNeedText: typeof data?.service_need_text === "string" ? data.service_need_text : "",
  }
}
