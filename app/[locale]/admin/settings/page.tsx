import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { SettingsView } from "@/components/admin/settings-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadSettings } from "@/lib/admin/settings"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminSettingsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const { rows } = await loadSettings(admin)
  return <SettingsView locale={toAdminLocale(locale)} rows={rows} />
}
