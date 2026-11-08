import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { SentinelWorkspace } from "@/components/sentinel/sentinel-workspace"
import type { Locale } from "@/lib/i18n/dictionaries"

export default async function SentinelPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/${locale}/auth/login?next=/${locale}/sentinel`)
  return <SentinelWorkspace locale={locale as Locale} />
}
