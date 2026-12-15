import { updateSession } from "./lib/supabase/proxy"
import { NextRequest, NextResponse } from "next/server"
import { defaultLocale, isLocale, LOCALE_COOKIE_KEY, stripLocale } from "./lib/i18n/routing"
import { legacyRedirectTarget } from "./lib/navigation/legacy-redirects"
import { isAffiliateOfferId } from "./lib/affiliate-offers"
import { pathAliasTarget } from "./lib/navigation/path-aliases"
import { isGuideSlug } from "./lib/ratgeber/slugs"
import { isVorlageSlug } from "./lib/horizon/vorlagen/slugs"
import { isPuckSlug } from "./lib/puck/slugs"
import { publishedPuckPageExists } from "./lib/puck/published-exists"
import { buildCsp, createNonce, CSP_HEADER, NONCE_HEADER } from "./lib/security/csp"

const localizedStaticPaths = new Set([
  "/", "/anspruch", "/kindergeld", "/za-nas", "/vertraege", "/documents", "/auth/login",
  "/auth/sign-up", "/auth/sign-up-success", "/auth/error", "/auth/forgot-password",
  "/auth/update-password", "/auth/mfa-verify", "/finanzamt", "/profil", "/dashboard",
  "/control-tower",
  "/protected", "/assistant", "/customer-assistant", "/konto/sicherheit", "/konto/integrationen/email", "/konto/vollmacht", "/vollmacht", "/vollmacht/organisation", "/steuer", "/steuer/providers", "/steuer/review",
  "/finanzbildung", "/datenschutz", "/agb", "/impressum", "/avv", "/subprocessors", "/contact",
  "/service-center", "/business", "/sentinel", "/pricing", "/welcome-desk", "/welcome-desk/standort",
  "/affiliate-hinweis", "/widerruf", "/app", "/functions", "/anfrage", "/zayavka",
  "/email-generator", "/pruefung", "/security", "/sicherheit", "/versicherungen", "/admin", "/admin/editor", "/admin/users",
  "/admin/forum", "/admin/logs", "/admin/agents", "/admin/security", "/kosten-senken", "/forum", "/schufa",
  "/admin/data", "/admin/analytics", "/admin/integrations", "/admin/settings", "/admin/commercial",
  "/admin/platform", "/admin/ai", "/admin/connectors", "/admin/api", "/admin/emails",
  "/ai-control-center",
])

/** Worker languages offered inside the Welcome Desk, but not site locales. */
const WORKER_LANGUAGE_PREFIXES = new Set(["ro", "pl", "uk", "en"])

function isKnownLocalizedPath(pathname: string) {
  const [, locale, ...segments] = pathname.split("/")
  if (!isLocale(locale)) return true
  const path = `/${segments.join("/")}`
  if (localizedStaticPaths.has(path)) return true
  if (segments[0] === "angebote" && segments.length === 2) return isAffiliateOfferId(segments[1])
  if (segments[0] === "go" && segments.length === 2) return isAffiliateOfferId(segments[1])
  // Only a well-formed slug can be a published page. An invalid slug is rejected
  // here, before the layout starts streaming, so it answers as a real 404.
  if (segments[0] === "p" && segments.length === 2) return isPuckSlug(segments[1])
  if (segments[0] === "admin" && segments[1] === "users" && segments.length === 3) return true
  if (segments[0] === "guide" && (segments.length === 1 || segments.length === 2)) return true
  if (segments[0] === "welcome-desk" && segments[1] === "join" && segments.length === 3 && /^[A-Za-z0-9_-]{43}$/.test(segments[2] ?? "")) return true
  // Printable payroll handoff summary; the page itself authorizes the case.
  if (segments[0] === "welcome-desk" && segments[1] === "standort" && segments[2] === "handoff" && segments.length === 4 && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segments[3] ?? "")) return true
  // A guide topic is checked against the slug list rather than the corpus, so an
  // unknown slug is rejected here. The page's own `notFound()` cannot do it: the root
  // layout reads cookies, so every response is already streaming by then and the
  // status is committed to 200 — the unknown slug would answer as a soft 404.
  // The Ratgeber and template corpora expose detail pages only; their former index
  // routes are intentionally not treated as valid pages.
  if (segments[0] === "ratgeber" && segments.length === 2 && isGuideSlug(segments[1])) return true
  // Same reason as the guide slugs: the template page cannot set the status once the
  // layout has begun streaming, so an unknown letter is rejected here and answered 404.
  if (segments[0] === "vorlagen" && segments.length === 2 && isVorlageSlug(segments[1])) return true
  if (segments[0] === "onboarding" && ["language", "services", "profile", "email", "tour", "finish"].includes(segments[1] ?? "")) return true
  return false
}

function localizedNotFound(locale: string) {
  const german = locale === "de"
  const title = german ? "Seite nicht gefunden" : "Страницата не е намерена"
  const home = german ? "Zur Startseite" : "Към началната страница"
  const body = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><title>${title}</title></head><body><main><h1>${title}</h1><a href="/${locale}">${home}</a></main></body></html>`
  return new NextResponse(body, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } })
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const segment = pathname.split("/")[1]
  const authPath = stripLocale(pathname)

  // Route handlers live outside the localized page tree. Preserve the query
  // string and HTTP method when recovering a previously localized auth URL.
  if (authPath === "/auth/callback" || authPath === "/auth/logout") {
    if (isLocale(segment)) {
      const url = request.nextUrl.clone()
      url.pathname = authPath
      return NextResponse.redirect(url, 307)
    }
    return await updateSession(request)
  }

  if (authPath === "/protected") {
    const url = request.nextUrl.clone()
    url.pathname = isLocale(segment) ? `/${segment}/dashboard` : "/dashboard"
    url.search = ""
    return NextResponse.redirect(url, 308)
  }

  // N7 legacy redirects. Applied before the localized catch-all can render the obsolete surface,
  // so a bookmarked legacy URL lands on its canonical destination instead of the legacy page. The
  // target is re-prefixed with the resolved locale, and any query string is dropped because the
  // legacy surfaces used it for view state that the canonical route does not accept.
  const legacyTarget = legacyRedirectTarget(pathname)
  if (legacyTarget) {
    const url = request.nextUrl.clone()
    url.pathname = isLocale(segment) ? `/${segment}${legacyTarget}` : legacyTarget
    url.search = ""
    return NextResponse.redirect(url, 308)
  }

  // German synonyms for routes that exist under an English or Bulgarian name. A German-speaking
  // reader types `Bürgeramt`, not `contact`; before this map the most likely guess was a 404.
  // Aliases resolve directly to canonical localized routes.
  const aliasTarget = pathAliasTarget(stripLocale(pathname))
  if (aliasTarget) {
    const url = request.nextUrl.clone()
    url.pathname = isLocale(segment) ? `/${segment}${aliasTarget}` : aliasTarget
    url.search = ""
    return NextResponse.redirect(url, 308)
  }

  if (isLocale(segment)) {
    if (!isKnownLocalizedPath(pathname)) return localizedNotFound(segment)
    // Published CMS pages are stored in the database, so the allowlist above can
    // only check the slug shape. The page's own `notFound()` cannot set the
    // status: the root layout reads cookies and the response is already streaming
    // at 200. A definite miss is therefore answered here. A transient lookup
    // failure (`null`) is left to the page so a live page is not hidden.
    // The lookup caches answers in this bundle. Invalidation from `savePage`
    // most likely does not reach this Map, so a newly published page may 404
    // for up to 15s and an unpublished one may stay visible for up to 60s.
    const segments = pathname.split("/").slice(2)
    if (segments[0] === "p" && segments.length === 2) {
      const exists = await publishedPuckPageExists(segment, segments[1])
      if (exists === false) return localizedNotFound(segment)
    }
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set("x-locale", segment)
    // The admin layout needs the path to decide whether to render its chrome: the
    // editor is a full-screen Puck surface and must not receive the admin rail.
    requestHeaders.set("x-pathname", pathname)
    // Nonce-based CSP: Next.js reads the policy from the request headers and stamps the
    // nonce on its own scripts; the layout passes it to next-themes' inline script.
    const nonce = createNonce()
    const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development" })
    requestHeaders.set(NONCE_HEADER, nonce)
    requestHeaders.set(CSP_HEADER, csp)
    const localizedRequest = new NextRequest(request, { headers: requestHeaders })
    const response = await updateSession(localizedRequest)
    response.headers.set(CSP_HEADER, csp)
    response.cookies.set(LOCALE_COOKIE_KEY, segment, { path: "/", maxAge: 31536000, sameSite: "lax" })
    return response
  }

  if (pathname.startsWith("/api") || pathname.startsWith("/_next") || pathname === "/favicon.ico") {
    return await updateSession(request)
  }

  const locale = request.cookies.get(LOCALE_COOKIE_KEY)?.value
  const resolvedLocale = isLocale(locale) ? locale : defaultLocale
  const url = request.nextUrl.clone()
  // A worker-language prefix (`/ro/welcome-desk`) is not a site locale. Prefixing it
  // again produced `/bg/ro/welcome-desk`, a 404 (audit L10); drop it instead.
  const rest = WORKER_LANGUAGE_PREFIXES.has(segment) ? pathname.slice(segment.length + 1) || "/" : pathname
  url.pathname = `/${resolvedLocale}${rest === "/" ? "" : rest}`
  return NextResponse.redirect(url)
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json|sw.js|code-map/|.*\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)",
  ],
}
