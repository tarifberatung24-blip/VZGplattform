import type { Metadata } from "next"
import { CustomerAssistant } from "@/components/customer-assistant/customer-assistant"
import { isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { absoluteUrl } from "@/lib/seo/site"

const content: Record<Locale, { title: string; description: string }> = {
  de: {
    title: "Kundenassistent für Leistungen und Tarife",
    description: "Geprüfte Informationen zu Leistungen, Produkten, FAQs und nächsten Schritten — mit menschlicher Beratung für persönliche Fragen.",
  },
  bg: {
    title: "Клиентски асистент за услуги и тарифи",
    description: "Проверена информация за услуги, продукти, често задавани въпроси и следващи стъпки — с човешка консултация за лични въпроси.",
  },
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: rawLocale } = await params
  const locale = isLocale(rawLocale) ? rawLocale : "bg"
  return {
    title: content[locale].title,
    description: content[locale].description,
    alternates: { canonical: absoluteUrl(`/${locale}/customer-assistant`) },
  }
}

export default async function CustomerAssistantPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params
  const locale = isLocale(rawLocale) ? rawLocale : "bg"
  return (
    <main className="min-h-[calc(100vh-5rem)] bg-muted/20 px-4 py-12 sm:px-6 lg:px-8">
      <CustomerAssistant locale={locale} />
    </main>
  )
}
