import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DataView } from "@/components/admin/data-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadData } from "@/lib/admin/data"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminDataPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const data = await loadData(admin)
  return <DataView locale={toAdminLocale(locale)} data={data} />
}
