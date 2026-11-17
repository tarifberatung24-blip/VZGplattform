import Link from "next/link"
import { redirect } from "next/navigation"
import { StandortPanel } from "@/components/welcome-desk/standort-panel"
import { siteCopy } from "@/lib/welcome-desk/pilot-copy"
import { isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { createClient } from "@/lib/supabase/server"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"

export const dynamic = "force-dynamic"

export const metadata = { robots: { index: false, follow: false } }

export default async function StandortPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale: Locale = isLocale(raw) ? raw : "bg"
  const copy = locale === "de" ? siteCopy.de : siteCopy.bg
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/welcome-desk/standort`))

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-4 py-24">
      <Link href={`/${locale}/welcome-desk`} className="text-sm text-muted-foreground">{copy.back}</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.intro}</p>
      <div className="mt-8">
        <StandortPanel locale={locale} />
      </div>
    </main>
  )
}
