"use client"

import { useEffect, useRef } from "react"
import type { Locale } from "@/lib/i18n/dictionaries"
import { campaignAttributionFromParams } from "@/lib/horizon/vollmacht/campaign-attribution"

export function CampaignVisitTracker({ locale }: { locale: Locale }) {
  const sent = useRef(false)
  useEffect(() => {
    if (sent.current) return
    sent.current = true
    const params = campaignAttributionFromParams(new URLSearchParams(window.location.search))
    const payload = {
      event: "landing_visit",
      locale,
      sessionId: crypto.randomUUID(),
      ...params,
    }
    const body = new Blob([JSON.stringify(payload)], { type: "application/json" })
    navigator.sendBeacon("/api/vollmacht/campaign-events", body)
  }, [locale])
  return null
}
