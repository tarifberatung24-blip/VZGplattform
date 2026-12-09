import { NextResponse } from "next/server"
import { getClientIp } from "@/lib/rate-limit"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { cachedWorkerGuidance } from "@/lib/welcome-desk/guidance-cache"
import {
  canonicalGermanLegalNotice,
  parseWorkerGuidanceMissing,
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
  const ip = getClientIp(request)
  const rate = await checkRateLimitDurable(`welcome-desk-guidance:${ip}`, { limit: 60, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const url = new URL(request.url)
  const lang = toLang(url.searchParams.get("lang"))
  // Only canonical paper-form / checklist document keys are accepted; free text
  // is rejected before anything can be forwarded to the translation provider.
  const parsed = parseWorkerGuidanceMissing(url.searchParams.get("missing"))
  if (!parsed.ok) {
    return NextResponse.json({ code: "WELCOME_DESK_GUIDANCE_MISSING_INVALID" }, { status: 400, headers: { "Cache-Control": "no-store" } })
  }
  const missing = parsed.keys

  // Cached per (language, keys): no personal data, so repeated calls cannot run up provider cost (audit L2).
  const guidance = await cachedWorkerGuidance(lang, missing)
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
