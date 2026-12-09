import { NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { getRequestKey } from "@/lib/rate-limit"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { campaignAttributionFromParams } from "@/lib/horizon/vollmacht/campaign-attribution"
import { writeVollmachtCampaignEvent } from "@/lib/horizon/vollmacht/campaign-events"

const eventSchema = z.object({
  event: z.literal("landing_visit"),
  locale: z.enum(["bg", "de"]),
  sessionId: z.string().uuid(),
  utm_source: z.string().max(100).nullable(),
  utm_medium: z.string().max(100).nullable(),
  utm_campaign: z.string().max(160).nullable(),
  utm_content: z.string().max(160).nullable(),
  referral_group: z.string().max(160).nullable(),
}).strict()

export async function POST(request: Request) {
  const rate = await checkRateLimitDurable(getRequestKey(request, "vollmacht-campaign"), { limit: 30, windowMs: 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429 })
  const parsed = eventSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_CAMPAIGN_EVENT" }, { status: 400 })
  const { data: { user } } = await (await createClient()).auth.getUser()
  const attribution = campaignAttributionFromParams(new URLSearchParams({
    ...(parsed.data.utm_source ? { utm_source: parsed.data.utm_source } : {}),
    ...(parsed.data.utm_medium ? { utm_medium: parsed.data.utm_medium } : {}),
    ...(parsed.data.utm_campaign ? { utm_campaign: parsed.data.utm_campaign } : {}),
    ...(parsed.data.utm_content ? { utm_content: parsed.data.utm_content } : {}),
    ...(parsed.data.referral_group ? { ref_group: parsed.data.referral_group } : {}),
  }))

  if (user) {
    await writeVollmachtCampaignEvent({ userId: user.id, event: "landing_visit", locale: parsed.data.locale, sessionId: parsed.data.sessionId, attribution })
    return new NextResponse(null, { status: 204 })
  }

  const supabase = await createClient()
  const { error } = await supabase.from("vollmacht_campaign_events").insert({
    user_id: null,
    session_id: parsed.data.sessionId,
    event_type: "landing_visit",
    locale: parsed.data.locale,
    ...attribution,
  })
  if (error && !error.code?.startsWith("23")) return NextResponse.json({ code: "CAMPAIGN_EVENT_UNAVAILABLE" }, { status: 503 })
  return new NextResponse(null, { status: 204 })
}
