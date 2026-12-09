import { NextResponse } from "next/server"
import { z } from "zod"
import { isLocale } from "@/lib/i18n/dictionaries"
import { getClientIp } from "@/lib/rate-limit"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { buildAssistantReply } from "@/lib/customer-assistant"

export const runtime = "nodejs"
export const maxDuration = 10

const requestSchema = z.object({
  question: z.string().trim().min(2).max(600),
  locale: z.string().optional(),
}).strict()

function requestKey(request: Request) {
  return getClientIp(request)
}

export async function POST(request: Request) {
  const rate = await checkRateLimitDurable(`customer-assistant:${requestKey(request)}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", retryAfter: rate.retryAfter }, {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfter) },
    })
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_ASSISTANT_REQUEST" }, { status: 400 })

  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "bg"
  const reply = buildAssistantReply(parsed.data.question, locale)
  return NextResponse.json(reply, {
    headers: { "Cache-Control": "no-store" },
  })
}
