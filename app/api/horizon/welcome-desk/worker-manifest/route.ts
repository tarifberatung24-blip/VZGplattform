import { NextResponse, type NextRequest } from "next/server"
import { isLocale } from "@/lib/i18n/dictionaries"
import { isInviteToken } from "@/lib/welcome-desk/pilot"

/**
 * Per-worker web app manifest: "Add to home screen" opens the worker's own
 * invite link as an app. It lives under /api because the locale proxy only
 * allows the bare invite path. Only the token's format is checked here (no
 * database read); the invite page verifies the token on every open.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? ""
  if (!isInviteToken(token)) return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 })
  const raw = request.nextUrl.searchParams.get("locale") ?? ""
  const locale = isLocale(raw) ? raw : "bg"
  const base = `/${locale}/welcome-desk/join/${encodeURIComponent(token)}`
  return NextResponse.json({
    id: base,
    name: "HORIZON",
    short_name: "HORIZON",
    start_url: base,
    scope: base,
    display: "standalone",
    orientation: "portrait",
    background_color: "#F8FAFC",
    theme_color: "#0f172a",
    icons: [{ src: "/icons/horizon-512.png", sizes: "1024x1024", type: "image/png", purpose: "any maskable" }],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } })
}
