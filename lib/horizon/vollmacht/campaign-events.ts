import "server-only"
import { createVollmachtServiceDb } from "./service-db"
import type { CampaignAttribution } from "./campaign-attribution"

export type VollmachtCampaignEvent = "landing_visit" | "registration_conversion" | "started" | "signed" | "email_connected" | "sent"

export async function writeVollmachtCampaignEvent(input: {
  userId: string
  event: VollmachtCampaignEvent
  locale: "bg" | "de"
  referenceId?: string
  sessionId?: string
  attribution: CampaignAttribution
}): Promise<boolean> {
  const db = createVollmachtServiceDb()
  if (!db) return false
  const { error } = await db.from("vollmacht_campaign_events").insert({
    user_id: input.userId,
    reference_id: input.referenceId ?? null,
    session_id: input.sessionId ?? null,
    event_type: input.event,
    locale: input.locale,
    ...input.attribution,
  })
  return !error
}
