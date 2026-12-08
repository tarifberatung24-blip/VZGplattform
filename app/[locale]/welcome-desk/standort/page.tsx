import { notFound, redirect } from "next/navigation"
import { CreateOrganizationPanel } from "@/components/welcome-desk/create-organization-panel"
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
  if (!memberships.some((membership) => isWelcomeDeskStaffRole(membership.role))) {
    // A signed-in employer with no company yet creates it here and becomes its owner.
    // Anyone who already belongs to an organization (e.g. as a worker) keeps the 404.
    if (memberships.length === 0) return <CreateOrganizationPanel locale={locale} />
    notFound()
  }

  return <StandortPanel locale={locale} />
}
