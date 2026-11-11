import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { IntegrationsView } from "@/components/admin/integrations-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadIntegrations } from "@/lib/admin/integrations"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminIntegrationsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const data = await loadIntegrations(admin)
  return <IntegrationsView locale={toAdminLocale(locale)} data={data} />
}
