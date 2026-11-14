import { publicUrl } from "@/lib/http/public-origin"
import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { exchangeGoogleCode, googleAccount, oauthStateHash, sealToken } from "@/lib/horizon/email/google-oauth"
import { LOCALE_COOKIE_KEY, isLocale } from "@/lib/i18n/routing"
import { defaultGoogleReturnPath, localeFromGoogleReturnPath, safeGoogleReturnPath } from "@/lib/horizon/email/return-path"
import { campaignAttributionFromMetadata } from "@/lib/horizon/vollmacht/campaign-attribution"
import { writeVollmachtCampaignEvent } from "@/lib/horizon/vollmacht/campaign-events"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const cookieStore = await cookies()
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_KEY)?.value
  const locale = isLocale(cookieLocale) ? cookieLocale : "bg"
  const returnTo = safeGoogleReturnPath(cookieStore.get("horizon_google_return_to")?.value) ?? defaultGoogleReturnPath(locale)
  const expected = cookieStore.get("horizon_google_oauth")?.value
  const state = url.searchParams.get("state")

  const finish = (parameter: "email" | "email_error", value: string) => {
    cookieStore.delete("horizon_google_oauth")
    cookieStore.delete("horizon_google_return_to")
    const target = new URL(publicUrl(returnTo, request))
    target.searchParams.set(parameter, value)
    return NextResponse.redirect(target)
  }

  if (!state || !expected || expected !== oauthStateHash(state)) return finish("email_error", "state_invalid")
  cookieStore.delete("horizon_google_oauth")

  if (url.searchParams.has("error")) return finish("email_error", "access_denied")
  const code = url.searchParams.get("code")
  if (!code) return finish("email_error", "callback_invalid")

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(publicUrl(`/${locale}/auth/login?next=${encodeURIComponent(returnTo)}`, request))

  try {
    const token = await exchangeGoogleCode(code)
    if (!token.refresh_token) return finish("email_error", "reconnect_required")
    const email = await googleAccount(token.access_token)
    const { error } = await supabase.from("user_email_connections").upsert({ user_id: user.id, provider: "google", email, access_token_ciphertext: sealToken(token.access_token), refresh_token_ciphertext: sealToken(token.refresh_token), access_token_expires_at: new Date(Date.now() + token.expires_in * 1000).toISOString(), scopes: (token.scope ?? "").split(" ").filter(Boolean), updated_at: new Date().toISOString() }, { onConflict: "user_id" })
    if (error) return finish("email_error", "connection_save_failed")
    const eventLocale = localeFromGoogleReturnPath(returnTo) ?? locale
    await writeVollmachtCampaignEvent({ userId: user.id, event: "email_connected", locale: eventLocale, attribution: campaignAttributionFromMetadata(user.user_metadata) })
    return finish("email", "google_connected")
  } catch {
    return finish("email_error", "provider_unavailable")
  }
}
