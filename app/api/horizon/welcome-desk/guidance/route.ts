import { NextResponse } from "next/server"
import { checkRateLimit } from "@/lib/rate-limit"
import {
  canonicalGermanLegalNotice,
  fallbackMissingDocumentGuidance,
  translateWorkerGuidance,
  type WorkerGuidanceLanguage,
} from "@/lib/welcome-desk/translation"

export const runtime = "nodejs"

const LANGS: readonly WorkerGuidanceLanguage[] = ["RO", "BG", "PL", "UK", "EN"]

function toLang(value: string | null): WorkerGuidanceLanguage {
  const upper = (value ?? "").trim().toUpperCase()
  if ((LANGS as readonly string[]).includes(upper)) return upper as WorkerGuidanceLanguage
  if (upper === "DE") return "EN" // German notice is already included; EN fallback is safe
  return "EN"
}

export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  const rate = checkRateLimit(`welcome-desk-guidance:${ip}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const url = new URL(request.url)
  const lang = toLang(url.searchParams.get("lang"))
  const missing = (url.searchParams.get("missing") ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 10)

  const guidance = await translateWorkerGuidance(lang, missing)
  return NextResponse.json(
    {
      guidance: guidance.text,
      language: guidance.language,
      source: guidance.source,
      germanLegalNotice: canonicalGermanLegalNotice(),
      missing,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  )
}
