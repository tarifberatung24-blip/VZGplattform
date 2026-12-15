"use client"

import { useEffect, useState } from "react"

/**
 * Attaches a service request to the signed-in account (`/dashboard?claim=<id>`),
 * the hand-over from the public request form to the account. Returns the message
 * to show once the attempt finished, or `null` while there is nothing to say.
 *
 * Same behaviour the old dashboard home had: one POST, the `claim` parameter is
 * removed from the address after a success so a reload does not repeat it.
 */
export function useClaimRequest(requestId: string | null | undefined, locale: "bg" | "de"): string | null {
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!requestId) return
    let active = true
    const failed = locale === "de" ? "Verbinden fehlgeschlagen." : "Свързването е неуспешно."
    void fetch("/api/service-requests/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId }),
    })
      .then((response) => {
        if (!active) return
        setStatus(response.ok ? (locale === "de" ? "Fall verbunden." : "Случаят е свързан.") : failed)
        if (response.ok) window.history.replaceState({}, "", window.location.pathname)
      })
      .catch(() => {
        if (active) setStatus(failed)
      })
    return () => {
      active = false
    }
  }, [requestId, locale])

  return status
}
