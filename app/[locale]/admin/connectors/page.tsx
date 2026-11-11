import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ConnectorsView } from "@/components/admin/connectors-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadConnectors } from "@/lib/admin/connectors"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminConnectorsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const data = await loadConnectors(admin)
  return <ConnectorsView locale={toAdminLocale(locale)} data={data} />
}
