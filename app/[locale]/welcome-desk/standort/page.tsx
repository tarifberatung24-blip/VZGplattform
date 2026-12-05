import { notFound, redirect } from "next/navigation"
import { StandortPanel } from "@/components/welcome-desk/standort-panel"
import { isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { createClient } from "@/lib/supabase/server"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"
import { isWelcomeDeskStaffRole } from "@/lib/welcome-desk/access"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"

export const dynamic = "force-dynamic"

export const metadata = { robots: { index: false, follow: false } }

export default async function StandortPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale: Locale = isLocale(raw) ? raw : "bg"
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/welcome-desk/standort`))
  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) throw new Error("Welcome Desk organization access could not be verified")
  if (!memberships.some((membership) => isWelcomeDeskStaffRole(membership.role))) notFound()

  return <StandortPanel locale={locale} />
}
