import type { Metadata, Viewport } from "next"
import { NextIntlClientProvider } from "next-intl"
import bgMessages from "@/messages/bg.json"
import deMessages from "@/messages/de.json"
import { Geist, Geist_Mono, Inter } from "next/font/google"
import { cookies, headers } from "next/headers"
import { Suspense } from "react"
import { ThemeProvider } from "@/components/theme-provider"
import { WorkspaceShell } from "@/components/finance/workspace-shell"
import { CookieNotice } from "@/components/horizon/cookie-notice"
import { ImpactTracking } from "@/components/horizon/impact-tracking"
import { IMPACT_SITE_VERIFICATION_ID, IMPACT_SITE_VERIFICATION_TEXT, IMPACT_VERIFICATION_SNIPPET } from "@/lib/cookies/impact"
import { PwaServiceWorker } from "@/components/pwa-service-worker"
import { GlobalHeader } from "@/components/layout/global-header"
import { JourneyTracker } from "@/components/journey/journey-tracker"
import { GlobalFooter } from "@/components/layout/global-footer"
import { NetworkThreads } from "@/components/marketing/network-threads"
import { SmokeLayer } from "@/components/marketing/smoke-layer"
import { Toaster } from "@/components/ui/sonner"
import { LanguageProvider } from "@/lib/i18n/language-context"
import { isLocale, defaultLocale, type Locale } from "@/lib/i18n/dictionaries"
import { isAdminPath, isKintexWorkspacePath } from "@/lib/kintex-navigation"
import { getAdmin } from "@/lib/admin/access"
import { LOCALE_COOKIE_KEY } from "@/lib/i18n/language-context"
import { SITE_URL } from "@/lib/seo/site"
import { JsonLdScript } from "@/components/seo/json-ld-script"
import { organizationJsonLd, webSiteJsonLd } from "@/lib/seo/json-ld"
import { legalProfile } from "@/lib/legal-profile"
import "./globals.css"

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })
const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "HORIZON by VZG — VZG CONSULT",
    template: "%s · HORIZON by VZG",
  },
  description:
    "HORIZON by VZG — Finanz- und Verwaltungsassistent für das Leben in Deutschland. Финансов и административен помощник за живота ти в Германия.",
  generator: undefined,
  applicationName: "HORIZON by VZG",
  keywords: [
    "HORIZON by VZG",
    "данъци Германия",
    "Steuererklärung",
    "Kindergeld",
    "Wohngeld",
    "Bürgergeld",
    "договори Германия",
    "българи в Германия",
  ],
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    siteName: "HORIZON by VZG",
    title: "HORIZON by VZG — VZG CONSULT",
    description: "Договори, документи, срокове и финансови задачи за живота ти в Германия.",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/horizon-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "HORIZON by VZG",
    statusBarStyle: "black-translucent",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f8fd" },
    { media: "(prefers-color-scheme: dark)", color: "#070d19" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const cookieStore = await cookies()
  const requestHeaders = await headers()
  const routeLocale = requestHeaders.get("x-locale")
  const stored = cookieStore.get(LOCALE_COOKIE_KEY)?.value
  const initialLocale: Locale = isLocale(routeLocale) ? routeLocale : isLocale(stored) ? stored : defaultLocale
  // The admin console and the Puck editor render their own chrome; the public
  // marketing header, footer and tracking must not wrap them.
  const requestPath = requestHeaders.get("x-pathname") ?? ""
  // Set by proxy.ts with the Content-Security-Policy; inline scripts must carry it.
  const nonce = requestHeaders.get("x-nonce") ?? undefined
  const publicMessages = initialLocale === "de" ? deMessages : bgMessages
  const bareChrome = isAdminPath(requestPath)
  // The admin entry point is offered only to an admin and only inside the workspace
  // shell, so a public page never pays for the extra auth lookup.
  const showAdminLink = !bareChrome && isKintexWorkspacePath(requestPath) ? Boolean(await getAdmin()) : false

  return (
    <html lang={initialLocale} suppressHydrationWarning className={`${inter.variable} ${geistSans.variable} ${geistMono.variable} bg-background`}>
      <head>
        {/* impact.com's snippet, inert (never executed) so its "Add website" check can find it.
            The script itself loads only after consent, see ImpactTracking. */}
        <script type="text/plain" data-consent="partner" dangerouslySetInnerHTML={{ __html: IMPACT_VERIFICATION_SNIPPET }} />
        {/* impact.com site verification: the same id as a meta tag and as the plain text segment. */}
        <meta name="Impact-Site-Verification" content={IMPACT_SITE_VERIFICATION_ID} />
        <script type="text/plain" data-impact-site-verification dangerouslySetInnerHTML={{ __html: IMPACT_SITE_VERIFICATION_TEXT }} />
        {/* Publisher and site identity, on every page. Rendered here rather than per
            page because a crawler may land on any URL first, and the site-level facts
            (who publishes it, what it is) do not depend on which page that was. */}
        <JsonLdScript data={[organizationJsonLd(legalProfile), webSiteJsonLd(initialLocale)]} />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider nonce={nonce}>
          <LanguageProvider initialLocale={initialLocale}>
            {bareChrome ? (
              children
            ) : (
              <>
                <SmokeLayer />
                <NetworkThreads />
                <GlobalHeader />
                <Suspense fallback={null}><WorkspaceShell showAdminLink={showAdminLink}>{children}</WorkspaceShell></Suspense>
                <PwaServiceWorker />
                <JourneyTracker />
                <CookieNotice />
                <ImpactTracking />
                <NextIntlClientProvider locale={initialLocale} messages={publicMessages}>
                  <GlobalFooter />
                </NextIntlClientProvider>
                <Toaster />
              </>
            )}
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
