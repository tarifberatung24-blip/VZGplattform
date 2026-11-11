import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { SecurityView } from "@/components/admin/security-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadSecurity } from "@/lib/admin/security"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminSecurityPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const result = await loadSecurity(admin)
  return (
    <SecurityView
      locale={toAdminLocale(locale)}
      purposes={result.purposes}
      accounts={result.accounts}
      error={result.error}
      notConfigured={result.notConfigured}
    />
  )
}
