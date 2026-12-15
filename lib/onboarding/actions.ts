"use server"

import { isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { isOnboardingServiceId } from "@/lib/navigation/service-catalog"
import { createClient } from "@/lib/supabase/server"
import { nextOnboardingStep } from "./state"

export const SERVICE_NEED_TEXT_MAX = 1000
export const SERVICE_PRIORITY_MAX = 4

export type OnboardingActionResult =
  | { ok: true }
  | { ok: false; error: "UNAUTHORIZED" | "INVALID_LOCALE" | "INVALID_SERVICES" | "NEED_REQUIRED" | "NEED_TOO_LONG" | "SAVE_FAILED" }

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id ?? null
}

/** Persists the chosen active UI language and advances to the services step. */
export async function selectOnboardingLanguage(rawLocale: unknown): Promise<OnboardingActionResult> {
  if (typeof rawLocale !== "string" || !isLocale(rawLocale)) return { ok: false, error: "INVALID_LOCALE" }
  const locale: Locale = rawLocale
  const userId = await currentUserId()
  if (!userId) return { ok: false, error: "UNAUTHORIZED" }

  const supabase = await createClient()
  const saved = await supabase
    .from("profiles")
    .upsert({
      id: userId,
      locale,
      preferred_language: locale,
      onboarding_step: nextOnboardingStep("language"),
    })
  if (saved.error) return { ok: false, error: "SAVE_FAILED" }
  return { ok: true }
}

/** Validates the selected service ids against the server catalog and stores the ordered list. */
export async function saveOnboardingServices(input: {
  priorities: unknown
  needText: unknown
}): Promise<OnboardingActionResult> {
  const userId = await currentUserId()
  if (!userId) return { ok: false, error: "UNAUTHORIZED" }

  const rawPriorities = Array.isArray(input.priorities) ? input.priorities : null
  if (!rawPriorities) return { ok: false, error: "INVALID_SERVICES" }
  const priorities: string[] = []
  for (const value of rawPriorities) {
    if (!isOnboardingServiceId(value) || priorities.includes(value)) return { ok: false, error: "INVALID_SERVICES" }
    priorities.push(value)
  }
  if (priorities.length > SERVICE_PRIORITY_MAX) return { ok: false, error: "INVALID_SERVICES" }

  const needText = typeof input.needText === "string" ? input.needText.trim() : ""
  if (needText.length > SERVICE_NEED_TEXT_MAX) return { ok: false, error: "NEED_TOO_LONG" }
  if (priorities.length === 0 && needText.length === 0) return { ok: false, error: "NEED_REQUIRED" }

  const supabase = await createClient()
  const saved = await supabase
    .from("profiles")
    .update({
      service_priorities: priorities,
      service_need_text: needText || null,
      services_selected_at: new Date().toISOString(),
      onboarding_step: nextOnboardingStep("services"),
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle()
  if (saved.error || !saved.data) return { ok: false, error: "SAVE_FAILED" }
  return { ok: true }
}

/** Marks the onboarding journey complete. Completed accounts never return to onboarding. */
export async function completeOnboarding(): Promise<OnboardingActionResult> {
  const userId = await currentUserId()
  if (!userId) return { ok: false, error: "UNAUTHORIZED" }
  const supabase = await createClient()
  const saved = await supabase
    .from("profiles")
    .update({ onboarding_step: "completed" })
    .eq("id", userId)
    .select("id")
    .maybeSingle()
  if (saved.error || !saved.data) return { ok: false, error: "SAVE_FAILED" }
  return { ok: true }
}
