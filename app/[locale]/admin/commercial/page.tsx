import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CommercialView } from "@/components/admin/commercial-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadCommercial } from "@/lib/admin/commercial"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminCommercialPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  return <CommercialView locale={toAdminLocale(locale)} data={loadCommercial()} />
}
