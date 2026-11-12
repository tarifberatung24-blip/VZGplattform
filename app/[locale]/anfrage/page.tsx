import type { Metadata } from "next"
import { defaultLocale, isLocale } from "@/lib/i18n/dictionaries"
import { publicPageMetadata } from "@/lib/seo/public-pages"

export { default } from "@/app/zayavka/page"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  return publicPageMetadata("/anfrage", isLocale(locale) ? locale : defaultLocale)
}
