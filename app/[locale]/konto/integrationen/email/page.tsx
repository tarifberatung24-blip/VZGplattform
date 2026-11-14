import type { Metadata } from "next"
import { WorkspacePage } from "@/components/layout/workspace-page-header"
import { EmailConnectionCard } from "@/components/finance/email-connection-card"
import { emailIntegrationPageCopy } from "@/lib/horizon/email/connect-copy"
import { loadEmailConnection } from "@/lib/horizon/email/connection"
import { requestLocale } from "@/lib/i18n/server-locale"
import { isLocale } from "@/lib/i18n/dictionaries"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: rawLocale } = await params
  const locale = isLocale(rawLocale) ? rawLocale : "bg"
  return { title: emailIntegrationPageCopy[locale].title, robots: { index: false, follow: false } }
}

export default async function EmailIntegrationPage() {
  const locale = await requestLocale()
  const connection = await loadEmailConnection()
  const copy = emailIntegrationPageCopy[locale]
  return (
    <WorkspacePage>
      <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8 sm:px-6">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">HORIZON · {copy.sectionLabel}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{copy.heading}</h1>
        </header>
        <EmailConnectionCard locale={locale} {...connection} returnTo={`/${locale}/konto/integrationen/email`} />
      </main>
    </WorkspacePage>
  )
}
