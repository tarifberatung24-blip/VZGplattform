import { publicUrl } from "@/lib/http/public-origin"
import { randomBytes } from "node:crypto"
import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { googleConsentUrl, oauthStateHash } from "@/lib/horizon/email/google-oauth"
import { defaultGoogleReturnPath, safeGoogleReturnPath } from "@/lib/horizon/email/return-path"
import { LOCALE_COOKIE_KEY, isLocale } from "@/lib/i18n/routing"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const cookieStore = await cookies()
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_KEY)?.value
  const locale = isLocale(cookieLocale) ? cookieLocale : "bg"
  const returnTo = safeGoogleReturnPath(url.searchParams.get("returnTo")) ?? defaultGoogleReturnPath(locale)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(publicUrl(`/${locale}/auth/login?next=${encodeURIComponent(returnTo)}`, request))
  try {
    const state = randomBytes(24).toString("base64url")
    cookieStore.set("horizon_google_oauth", oauthStateHash(state), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" })
    cookieStore.set("horizon_google_return_to", returnTo, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" })
    return NextResponse.redirect(googleConsentUrl(state))
  } catch (error) {
    console.error("[google-oauth] connect not configured", { reason: error instanceof Error ? error.message.slice(0, 120) : "unknown" })
    return NextResponse.json({ code: "GOOGLE_OAUTH_NOT_CONFIGURED" }, { status: 503 })
  }
}
