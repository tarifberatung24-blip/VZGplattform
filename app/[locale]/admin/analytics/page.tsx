import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { AnalyticsView } from "@/components/admin/analytics-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadAnalytics } from "@/lib/admin/analytics"
import { loadOnboardingServiceStats } from "@/lib/admin/onboarding-analytics"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminAnalyticsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const [data, onboarding] = await Promise.all([loadAnalytics(admin), loadOnboardingServiceStats(admin)])
  return <AnalyticsView locale={toAdminLocale(locale)} data={data} onboarding={onboarding} />
}
