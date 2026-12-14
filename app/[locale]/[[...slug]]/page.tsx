import {notFound, redirect} from "next/navigation"
import { isKintexWorkspacePath } from "@/lib/kintex-navigation"
import HomePage from "@/app/page"
import AnspruchPage from "@/app/anspruch/page"
import KindergeldPage from "@/app/kindergeld/page"
import ZaNasPage from "@/app/za-nas/page"
import VertraegePage from "@/app/vertraege/page"
import DocumentsPage from "@/app/documents/page"
import LoginPage from "@/app/auth/login/page"
import SignUpPage from "@/app/auth/sign-up/page"
import SignUpSuccessPage from "@/app/auth/sign-up-success/page"
import AuthErrorPage from "@/app/auth/error/page"
import ForgotPasswordPage from "@/app/auth/forgot-password/page"
import UpdatePasswordPage from "@/app/auth/update-password/page"
import MfaVerifyPage from "@/app/auth/mfa-verify/page"
import FinanzamtPage from "@/app/finanzamt/page"
import ProfilPage from "@/app/profil/page"
import ProtectedPage from "@/app/protected/page"
import AssistantPage from "@/app/assistant/page"
import AccountSecurityPage from "@/app/konto/sicherheit/page"
import SteuerPage from "@/app/steuer/page"
import ProvidersPage from "@/app/steuer/providers/page"
import ReviewPage from "@/app/steuer/review/page"
import DatenschutzPage from "@/app/datenschutz/page"
import AgbPage from "@/app/agb/page"
import ImpressumPage from "@/app/impressum/page"
import ContactPage from "@/app/[locale]/contact/page"
import ServiceCenterPage from "@/app/service-center/page"
import PricingPage from "@/app/pricing/page"
import WelcomeDeskPage from "@/app/welcome-desk/page"
import BusinessWorkspacePage from "@/app/business/page"
import { SentinelWorkspace } from "@/components/sentinel/sentinel-workspace"
import AffiliateNoticePage from "@/app/affiliate-hinweis/page"
import WithdrawalPage from "@/app/widerruf/page"
import AppInstallPage from "@/app/app/page"
import FinanzbildungPage from "@/app/finanzbildung/page"
import { hasSupabaseConfig } from "@/lib/supabase/config"
import { createClient } from "@/lib/supabase/server"
import { isLocale, defaultLocale, type Locale } from "@/lib/i18n/dictionaries"
import { publicPageMetaFor } from "@/lib/seo/public-pages"
import { pageMetadata } from "@/lib/seo/metadata"

/**
 * Onboarding outlet for the localized catch-all. The four real step pages live
 * at /{locale}/onboarding/{step} and take precedence, so this only sees the bare
 * /onboarding path or an unknown step. It resolves the user's actual step and
 * redirects there rather than rendering a duplicate step with no session user,
 * so every onboarding step has exactly one renderer.
 */
async function OnboardingOutlet({ locale }: { locale: string; step?: string }): Promise<never> {
  const { onboardingStepDestination } = await import("@/lib/onboarding/guard")
  return redirect(await onboardingStepDestination(locale))
}

const pages: Record<string, React.ComponentType> = {
  "": HomePage, anspruch: AnspruchPage, kindergeld: KindergeldPage, "za-nas": ZaNasPage,
  vertraege: VertraegePage, documents: DocumentsPage,
  "auth/login": LoginPage, "auth/sign-up": SignUpPage, "auth/sign-up-success": SignUpSuccessPage, "auth/error": AuthErrorPage,
  "auth/forgot-password": ForgotPasswordPage, "auth/update-password": UpdatePasswordPage, "auth/mfa-verify": MfaVerifyPage,
  finanzamt: FinanzamtPage, profil: ProfilPage, dashboard: ProtectedPage, protected: ProtectedPage, assistant: AssistantPage, "konto/sicherheit": AccountSecurityPage,
  steuer: SteuerPage, "steuer/providers": ProvidersPage, "steuer/review": ReviewPage, finanzbildung: FinanzbildungPage, datenschutz: DatenschutzPage, agb: AgbPage, impressum: ImpressumPage, contact: ContactPage, "service-center": ServiceCenterPage, pricing: PricingPage, "welcome-desk": WelcomeDeskPage, business: BusinessWorkspacePage, sentinel: (() => null) as React.ComponentType, "affiliate-hinweis": AffiliateNoticePage, widerruf: WithdrawalPage, app: AppInstallPage,
}

async function SentinelOutlet({ locale }: { locale: string }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/${locale}/auth/login?next=/${locale}/sentinel`)
  return <SentinelWorkspace locale={locale as Locale} />
}

export const dynamicParams = false

export function generateStaticParams() {
  const locales = ["bg", "de"]
  const knownSlugs = Object.keys(pages).map((path) => path.split("/"))
  return locales.flatMap((locale) => [
    { locale, slug: [] },
    ...knownSlugs.map((slug) => ({ locale, slug })),
  ])
}

export async function generateMetadata({params}: {params: Promise<{locale: string; slug?: string[]}>}) {
  const {locale: rawLocale, slug = []} = await params
  const path = slug.join("/")

  if (isKintexWorkspacePath(`/${path}`)) {
    return { title: { absolute: "HORIZON by VZG — VZG CONSULT" }, description: "HORIZON by VZG — administrative support for life in Germany" }
  }

  // Login and the rest of the auth flow are not public documents. This is the
  // only metadata a crawler sees for `/bg/auth/*`, because those URLs render
  // through this catch-all rather than `app/auth/layout.tsx`.
  if (path === "auth" || path.startsWith("auth/")) {
    return { robots: { index: false, follow: false } }
  }

  // Every page in `pages` below renders as a child of this route, so its own
  // `metadata` export never runs and this is the only metadata a crawler sees.
  // Returning `{}` here shipped one title for all sixteen public pages.
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale
  const meta = publicPageMetaFor(path)
  if (!meta) return {}
  return pageMetadata({
    path: `/${path}`,
    locale,
    title: meta.title[locale],
    description: meta.description[locale],
    keywords: meta.keywords?.[locale],
  })
}

export default async function LocalizedPage({params}: {params: Promise<{locale: string; slug?: string[]}>}) {
  const {locale, slug = []} = await params
  if (slug.length === 0 && hasSupabaseConfig()) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) redirect(`/${locale}/control-tower`)
  }
  if (slug.join("/") === "protected") redirect("/dashboard")
  if (slug[0] === "onboarding") return <OnboardingOutlet locale={locale} step={slug[1]} />
  if (slug.join("/") === "sentinel") return <SentinelOutlet locale={locale} />
  const Page = pages[slug.join("/")]
  if (!Page) notFound()
  return <Page />
}
