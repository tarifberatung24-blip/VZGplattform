import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { OverviewView } from "@/components/admin/overview-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadOverview, type OverviewResult } from "@/lib/admin/overview"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminOverviewPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  // A thrown source (network, SDK) must degrade to the "not available" state, never crash the page.
  const { counts, error, generatedAt } = await loadOverview(admin).catch((cause: unknown): OverviewResult => {
    console.error("[admin] overview failed", cause)
    return { counts: null, error: null, failedSources: [], generatedAt: new Date().toISOString() }
  })
  return <OverviewView locale={toAdminLocale(locale)} counts={counts} error={error} generatedAt={generatedAt} />
}
