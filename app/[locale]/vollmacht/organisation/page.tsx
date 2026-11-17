import Link from "next/link"
import { redirect } from "next/navigation"
import { VollmachtAdvisorList } from "@/components/vollmacht/advisor-list"
import { vollmachtMvpCopy } from "@/lib/horizon/vollmacht/mvp-copy"
import { isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { createClient } from "@/lib/supabase/server"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"

export const dynamic = "force-dynamic"
export const metadata = { robots: { index: false, follow: false } }

export default async function VollmachtOrganisationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params
  const locale: Locale = isLocale(raw) ? raw : "bg"
  const copy = locale === "de" ? vollmachtMvpCopy.de : vollmachtMvpCopy.bg
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/vollmacht/organisation`))

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-4 py-24">
      <Link href={`/${locale}/konto/vollmacht`} className="text-sm text-muted-foreground">{copy.back}</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{copy.advisorTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.advisorIntro}</p>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">{copy.gdpr}</p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.ai}</p>
      <div className="mt-8">
        <VollmachtAdvisorList locale={locale} />
      </div>
    </main>
  )
}
