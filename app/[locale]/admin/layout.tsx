import type { ReactNode } from "react"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"

import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-sidebar"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { isChromelessAdminPath } from "@/lib/admin/nav"
import { stripLocale } from "@/lib/i18n/routing"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { children: ReactNode; params: Promise<{ locale: string }> }

/**
 * The one gate for every admin page. `getAdmin()` answers null for everyone who is
 * not on the env allow-list, and the whole subtree answers 404 — never 403, which
 * would confirm the route exists.
 *
 * The editor is chromeless: it is a full-screen Puck surface with its own header,
 * so the admin rail and mobile bar are withheld for it.
 */
export default async function AdminLayout({ children, params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()

  const adminLocale = toAdminLocale(locale)
  const path = stripLocale((await headers()).get("x-pathname") ?? `/${locale}`)
  if (isChromelessAdminPath(path)) return <>{children}</>

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <AdminSidebar locale={adminLocale} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminMobileNav locale={adminLocale} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  )
}
