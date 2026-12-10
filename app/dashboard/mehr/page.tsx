import { redirect } from "next/navigation"
import { cookies, headers } from "next/headers"
import { DashboardMore } from "@/components/dashboard/dashboard-more"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { readOnboardingStep } from "@/lib/onboarding/profile"
import { onboardingPath } from "@/lib/onboarding/state"
import { LOCALE_COOKIE_KEY } from "@/lib/i18n/language-context"
import { isLocale, defaultLocale } from "@/lib/i18n/dictionaries"
import { computeYourValue, type ValueSaving } from "@/lib/value/your-value"
import { findGrundversorgung, type GrundversorgungInput } from "@/lib/value/grundversorgung"

export default async function DashboardMorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login?next=/dashboard/mehr")

  const routeLocale = (await headers()).get("x-locale")
  const storedLocale = (await cookies()).get(LOCALE_COOKIE_KEY)?.value
  const locale = isLocale(routeLocale) ? routeLocale : isLocale(storedLocale) ? storedLocale : defaultLocale
  const onboardingTarget = onboardingPath((await readOnboardingStep()).step, locale)
  if (onboardingTarget) redirect(onboardingTarget)

  const householdId = await ensureHousehold(supabase)
  const [profileResult, contractsResult, reviewDocumentsResult, deadlinesResult, energyResult, savingsResult] = await Promise.all([
    supabase.from("profiles").select("completeness").eq("id", user.id).maybeSingle(),
    supabase.from("contracts").select("id,title,category,provider_name,monthly_amount,status,created_at,end_date,cancellation_deadline,review_status").eq("household_id", householdId).order("created_at", { ascending: false }).limit(100),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("household_id", householdId).eq("processing_status", "needs_review"),
    supabase.from("deadlines").select("id,title,due_at,status,created_at").eq("user_id", user.id).order("due_at", { ascending: true, nullsFirst: false }).limit(5),
    supabase.from("contracts").select("id,title,category,provider_name,notes,extracted_facts").eq("household_id", householdId).in("category", ["electricity", "gas", "energy", "strom"]).limit(50),
    supabase.from("household_savings").select("status,annual_saving_cents").eq("user_id", user.id),
  ])

  const yourValue = computeYourValue(contractsResult.data ?? [], savingsResult.error ? [] : ((savingsResult.data ?? []) as ValueSaving[]))
  const grundversorgung = findGrundversorgung((energyResult.data ?? []) as GrundversorgungInput[])

  return <DashboardMore
    reminders={deadlinesResult.data ?? []}
    contracts={contractsResult.data ?? []}
    reviewCount={reviewDocumentsResult.count ?? 0}
    profileCompleteness={profileResult.data?.completeness}
    yourValue={yourValue}
    grundversorgung={grundversorgung}
  />
}
