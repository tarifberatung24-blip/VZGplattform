import Link from "next/link"
import { redirect } from "next/navigation"
import { Users } from "lucide-react"
import { AgencyNoAccess } from "@/components/agency/agency-no-access"
import { StandortPanel } from "@/components/welcome-desk/standort-panel"
import { TeamPanel } from "@/components/welcome-desk/team-panel"
import { getDictionary, isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { createClient } from "@/lib/supabase/server"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"
import { mayManageMembers } from "@/lib/welcome-desk/members"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { agencyHref, resolveAgencyAccess } from "@/lib/welcome-desk/workspace-access"

export const dynamic = "force-dynamic"

export const metadata = { robots: { index: false, follow: false } }

export default async function StandortPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams?: Promise<{ view?: string }>
}) {
  const { locale: raw } = await params
  const { view } = (await searchParams) ?? {}
  const locale: Locale = isLocale(raw) ? raw : "bg"
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/welcome-desk/standort`))
  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) throw new Error("Welcome Desk organization access could not be verified")
  const access = resolveAgencyAccess(memberships)
  // A worker gets the worker view, never the staff desk. Nobody can create a
  // company here (self-service creation was a privilege escalation, PR #294).
  if (access.kind === "worker") redirect(`/${locale}${agencyHref("worker")}`)
  if (access.kind !== "staff") return <AgencyNoAccess />

  // Team management is offered only to an organization's owner/admin; the API
  // re-checks the role on every request.
  const managedIds = memberships.filter((membership) => mayManageMembers(membership.role)).map((membership) => membership.organizationId)

  if (view === "team") {
    if (managedIds.length === 0) redirect(`/${locale}/welcome-desk/standort`)
    const { data } = await supabase.from("organizations").select("id, name").in("id", managedIds)
    const organizations = ((data ?? []) as Array<{ id: string; name: string }>)
    const ordered = managedIds.map((id) => organizations.find((org) => org.id === id) ?? { id, name: id.slice(0, 8) })
    return <TeamPanel organizations={ordered} />
  }

  const copy = getDictionary(locale).agency.team
  return (
    <>
      {managedIds.length > 0 ? (
        <div className="bg-[#F8FAFC] px-4 pt-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1100px] justify-end">
            <Link
              href={`/${locale}/welcome-desk/standort?view=team`}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Users className="size-4 text-slate-500" aria-hidden="true" />
              {copy.manage}
            </Link>
          </div>
        </div>
      ) : null}
      <StandortPanel locale={locale} />
    </>
  )
}
