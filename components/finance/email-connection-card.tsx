"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { CheckCircle2, ChevronDown, LoaderCircle, Mail, Plus, ShieldAlert, Unlink } from "lucide-react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { emailConnectionCopy } from "@/lib/horizon/email/connect-copy"
import type { Locale } from "@/lib/i18n/dictionaries"

export function EmailConnectionCard({
  locale,
  connected,
  email,
  available,
  reconnectRequired = false,
  unavailableReason = null,
  returnTo,
}: {
  locale: Locale
  connected: boolean
  email: string | null
  available: boolean
  reconnectRequired?: boolean
  unavailableReason?: "oauth_not_configured" | "connection_lookup_failed" | null
  returnTo?: string
}) {
  const router = useRouter()
  const copy = emailConnectionCopy[locale]
  const [notice, setNotice] = useState("")
  const [expanded, setExpanded] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [busy, setBusy] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [needsReconnect, setNeedsReconnect] = useState(reconnectRequired)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const status = params.get("email")
    const error = params.get("email_error")
    if (status === "google_connected") {
      setNeedsReconnect(false)
      setNotice(copy.successNotice)
    } else if (error === "reconnect_required") {
      setNeedsReconnect(true)
      setNotice(copy.reconnectRequired)
    } else if (error) {
      setNotice(error === "access_denied" ? copy.authorizationDeclined : copy.connectionFailed)
    }
    if (!status && !error) return
    params.delete("email")
    params.delete("email_error")
    const query = params.toString()
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`)
  }, [copy.authorizationDeclined, copy.connectionFailed, copy.reconnectRequired, copy.successNotice])

  async function disconnect() {
    setBusy(true)
    setNotice("")
    try {
      const response = await fetch("/api/integrations/google/disconnect", { method: "DELETE" })
      if (!response.ok) throw new Error("disconnect_failed")
      setNotice(copy.disconnected)
      setConfirmDisconnect(false)
      router.refresh()
    } catch {
      setNotice(copy.connectionUnavailable)
    } finally {
      setBusy(false)
    }
  }

  const connectHref = `/api/integrations/google/connect?returnTo=${encodeURIComponent(returnTo ?? `/${locale}/konto/integrationen/email`)}`

  return (
    <section className="paper overflow-hidden p-5 sm:p-6" aria-labelledby="email-connection-title">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Mail className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="email-connection-title" className="text-lg font-semibold tracking-tight text-foreground">
            <BrandText text={copy.heading} />
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground"><BrandText text={copy.intro} /></p>
        </div>
      </div>

      {connected && email ? (
        <div className="mt-5 rounded-xl border border-success/25 bg-success/5 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
            <BrandText text={copy.connectedAs} /> <span className="break-all font-normal">{email}</span>
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.connectedNote}</p>
          {needsReconnect ? <p role="alert" className="mt-3 flex gap-2 text-sm text-amber-700 dark:text-amber-300"><ShieldAlert className="size-4 shrink-0" aria-hidden="true" />{copy.reconnectRequired}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href={connectHref}><Plus className="mr-2 size-4" aria-hidden="true" />{copy.reconnect}</Link></Button>
            <Button type="button" variant="ghost" onClick={() => setConfirmDisconnect((value) => !value)}><Unlink className="mr-2 size-4" aria-hidden="true" />{copy.disconnect}</Button>
          </div>
          {confirmDisconnect ? <div className="mt-3 rounded-lg border border-border p-3" role="group" aria-label={copy.disconnectQuestion}>
            <p className="text-sm text-muted-foreground">{copy.disconnectQuestion}</p>
            <div className="mt-3 flex gap-2"><Button type="button" variant="destructive" disabled={busy} onClick={() => void disconnect()}>{busy ? <LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> : null}{copy.confirmDisconnect}</Button><Button type="button" variant="outline" onClick={() => setConfirmDisconnect(false)}>{copy.cancelDisconnect}</Button></div>
          </div> : null}
        </div>
      ) : (
        <div className="mt-5">
          {unavailableReason ? <p role="status" className="mb-3 text-sm text-amber-700 dark:text-amber-300">{unavailableReason === "connection_lookup_failed" ? copy.connectionUnavailable : copy.notConfiguredNotice}</p> : null}
          {needsReconnect ? <p role="alert" className="mb-3 text-sm text-amber-700 dark:text-amber-300">{copy.reconnectRequired}</p> : null}
          {available ? <Button asChild disabled={connecting}><Link href={connectHref} aria-busy={connecting} onClick={() => setConnecting(true)}>{connecting ? <LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> : <Plus className="mr-2 size-4" aria-hidden="true" />}{connecting ? copy.connecting : copy.connect}</Link></Button> : <p role="status" className="text-sm text-muted-foreground">{copy.notConfiguredNotice}</p>}
        </div>
      )}

      <button type="button" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
        <BrandText text={copy.disclosure} /><ChevronDown className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {expanded ? <p className="mt-3 max-w-3xl rounded-lg bg-secondary/60 p-4 text-sm leading-6 text-muted-foreground">{copy.disclosureText}</p> : null}
      {notice ? <p role="status" className="mt-4 text-sm text-primary">{notice}</p> : null}
      {unavailableReason ? <p className="mt-2 text-xs text-muted-foreground">{copy.securityNote}</p> : null}
    </section>
  )
}
