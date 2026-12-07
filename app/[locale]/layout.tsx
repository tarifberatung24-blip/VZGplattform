import type {Metadata} from "next"
import {NextIntlClientProvider} from "next-intl"
import {getMessages, setRequestLocale} from "next-intl/server"
import {headers} from "next/headers"
import {notFound} from "next/navigation"
import {routing, type Locale} from "@/i18n/routing"
import {SITE_NAME, absoluteUrl} from "@/lib/seo/site"
import {pageMetadata} from "@/lib/seo/metadata"
import {publicPageMetaFor} from "@/lib/seo/public-pages"

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}))
}

const localeMetadata: Record<Locale, {title: string; description: string; keywords: string[]}> = {
  bg: {
    title: "HORIZON by VZG — VZG CONSULT",
    description: "Финансовият и административен помощник за живота ти в Германия.",
    keywords: ["данъци Германия", "Kindergeld", "договори Германия", "българи в Германия"],
  },
  de: {
    title: "HORIZON by VZG — VZG CONSULT",
    description: "Dein Finanz- und Verwaltungsassistent für das Leben in Deutschland.",
    keywords: ["Steuererklärung Deutschland", "Kindergeld", "Verträge Deutschland", "Finanzassistent"],
  },
}

export async function generateMetadata({params}: {params: Promise<{locale: string}>}): Promise<Metadata> {
  const {locale} = await params
  if (!routing.locales.includes(locale as Locale)) return {}
  if ((await headers()).get("x-pathname") === `/${locale}/vp-verse`) {
    const meta = publicPageMetaFor("vp-verse")
    if (meta) {
      return pageMetadata({
        path: "/vp-verse",
        locale,
        title: meta.title[locale as Locale],
        description: meta.description[locale as Locale],
        keywords: meta.keywords?.[locale as Locale],
      })
    }
  }
  const content = localeMetadata[locale as Locale]
  return {
    // `absolute` stops the root layout's "%s · HORIZON by VZG" template from
    // doubling the brand on localized defaults; `template` still suffixes
    // child pages that set their own title (e.g. "Kfz-Versicherung").
    title: {
      absolute: content.title,
      template: "%s · HORIZON by VZG",
    },
    description: content.description,
    keywords: content.keywords,
    alternates: {
      languages: {
        bg: "/bg",
        de: "/de",
      },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: content.title,
      description: content.description,
      locale: locale === "de" ? "de_DE" : "bg_BG",
      images: [{ url: absoluteUrl("/logo-horizon.png"), width: 1217, height: 174, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: content.title,
      description: content.description,
      images: [absoluteUrl("/logo-horizon.png")],
    },
  }
}

export default async function LocaleLayout({children, params}: {children: React.ReactNode; params: Promise<{locale: string}>}) {
  const {locale} = await params
  if (!routing.locales.includes(locale as Locale)) notFound()
  setRequestLocale(locale as Locale)
  const messages = await getMessages()
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
}
