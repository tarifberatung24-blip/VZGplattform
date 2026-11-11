import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { PlatformView } from "@/components/admin/platform-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadPlatform } from "@/lib/admin/platform"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminPlatformPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const data = await loadPlatform(admin)
  return <PlatformView locale={toAdminLocale(locale)} data={data} />
}
