import { redirect } from "next/navigation"
import { cookies, headers } from "next/headers"
import { ChatDashboard } from "@/components/chat-dashboard/chat-dashboard"
import { createClient } from "@/lib/supabase/server"
import { readOnboardingStep } from "@/lib/onboarding/profile"
import { onboardingPath } from "@/lib/onboarding/state"
import { LOCALE_COOKIE_KEY } from "@/lib/i18n/language-context"
import { isLocale, defaultLocale } from "@/lib/i18n/dictionaries"
import { consumerDashboardViewRedirect } from "@/lib/navigation/chat-first"

/**
 * The consumer dashboard is one chat window (chat-first redesign).
 *
 * The former multi-view dashboard (overview, "Mehr" with reminders, the worker
 * agency view, the letter explainer view) is no longer a consumer UI path: any
 * `?view=…` lands back on the chat. Their server logic and APIs are unchanged and
 * stay reachable from the chat flow; Control Tower remains the admin/B2B layer.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ view?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login?next=/dashboard")

  // Re-applied here, not only in the proxy: a user who has not finished
  // first-login onboarding must not reach the dashboard. The locale comes from
  // the resolved route segment (proxy.ts sets x-locale), the cookie is a fallback.
  const routeLocale = (await headers()).get("x-locale")
  const storedLocale = (await cookies()).get(LOCALE_COOKIE_KEY)?.value
  const locale = isLocale(routeLocale) ? routeLocale : isLocale(storedLocale) ? storedLocale : defaultLocale
  const onboardingTarget = onboardingPath((await readOnboardingStep()).step, locale)
  if (onboardingTarget) redirect(onboardingTarget)

  const params = searchParams ? await searchParams : {}
  const viewTarget = consumerDashboardViewRedirect(params.view, locale)
  if (viewTarget) redirect(viewTarget)

  const firstName = typeof user.user_metadata?.first_name === "string" ? user.user_metadata.first_name : null
  return (
    <main className="px-0 py-0 sm:px-2">
      <ChatDashboard firstName={firstName} />
    </main>
  )
}
