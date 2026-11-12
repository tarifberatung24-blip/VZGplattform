"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { CheckCircle2, Mail, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { emailConnectionCopy } from "@/lib/horizon/email/connect-copy"
import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * The e-mail connection card.
 *
 * This is the visible entry point to the Google OAuth flow that already existed
 * behind `/api/integrations/google/connect` but had no reachable control: the
 * callback redirects to the contracts page, so the connection belongs here.
 *
 * The card never claims a mailbox is linked unless the server said so. When the
 * deployment lacks the OAuth configuration, the flow answers 503 and the card
 * reports that the connection is not configured instead of implying success.
 */
export function EmailConnectionCard({
  locale,
  connected,
  email,
  available,
}: {
  locale: Locale
  connected: boolean
  email: string | null
  available: boolean
}) {
  const copy = emailConnectionCopy[locale]
  const [notice, setNotice] = useState("")

  // The callback returns here with `?email=google_connected` after a successful
  // consent. The flag is consumed once and stripped from the URL so a reload does
  // not replay a confirmation that is no longer news.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("email") !== "google_connected") return
    setNotice(copy.successNotice)
    params.delete("email")
    const query = params.toString()
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`)
  }, [copy.successNotice])

  return (
    <section className="paper p-5" aria-labelledby="email-connection-title">
      <div className="flex items-center gap-2">
        <Mail className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        <h2 id="email-connection-title" className="font-semibold">
          <BrandText text={copy.heading} />
        </h2>
      </div>

      {connected ? (
        <div className="mt-4 space-y-3">
          <p className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            <span className="font-medium">{copy.connectedAs}</span>
            <span className="text-muted-foreground">{email}</span>
          </p>
          <p className="text-sm leading-6 text-muted-foreground">{copy.connectedNote}</p>
          {available ? (
            <Button asChild variant="outline">
              <Link href="/api/integrations/google/connect">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                {copy.reconnect}
              </Link>
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">{copy.intro}</p>
          {available ? (
            <Button asChild variant="outline">
              <Link href="/api/integrations/google/connect">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                {copy.connect}
              </Link>
            </Button>
          ) : (
            <p role="status" className="text-sm text-destructive">
              {copy.notConfiguredNotice}
            </p>
          )}
        </div>
      )}

      {notice ? (
        <p role="status" className="mt-3 text-sm text-primary">
          {notice}
        </p>
      ) : null}

      <p className="mt-4 text-xs leading-5 text-muted-foreground">{copy.securityNote}</p>
    </section>
  )
}
