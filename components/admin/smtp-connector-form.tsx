"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { SmtpConnectorFields } from "@/lib/horizon/connectors/types"

/**
 * The SMTP connector editor — the first real write control in the admin console.
 *
 * It talks to `/api/admin/connectors/smtp`, which is admin-gated and seals the
 * password before it reaches the database. The component never receives a
 * password back: it shows only whether one is stored, and an empty password field
 * means "keep the stored one".
 *
 * "Save" and "Test" are separate on purpose. A test connects to the server with
 * the values as typed and reports a plain-language result; a save persists them.
 * Testing before saving lets the owner confirm a relay works without committing a
 * configuration that silently fails on the next real send.
 */

type Status = { tone: "ok" | "error"; text: string } | null

const EMPTY_FIELDS: SmtpConnectorFields = { host: "", port: "587", secure: "", from: "", user: "", heloName: "" }

export function SmtpConnectorForm({
  locale,
  initialFields,
  hasSecret,
  source,
}: {
  locale: AdminLocale
  initialFields: SmtpConnectorFields | null
  hasSecret: boolean
  source: "database" | "environment" | "none"
}) {
  const copy = adminCopy(locale)
  const [fields, setFields] = useState<SmtpConnectorFields>(initialFields ?? EMPTY_FIELDS)
  const [password, setPassword] = useState("")
  const [secretStored, setSecretStored] = useState(hasSecret)
  const [status, setStatus] = useState<Status>(null)
  const [busy, setBusy] = useState<"save" | "test" | "clear" | null>(null)

  const sourceLabel =
    source === "database" ? copy.smtpSourceDatabase : source === "environment" ? copy.smtpSourceEnvironment : copy.smtpSourceNone

  function set<K extends keyof SmtpConnectorFields>(key: K, value: string) {
    setFields((current) => ({ ...current, [key]: value }))
  }

  function reasonText(reason: string | undefined): string {
    switch (reason) {
      case "password_missing":
        return copy.smtpReasonPasswordMissing
      case "incomplete_configuration":
        return copy.smtpReasonIncomplete
      case "auth_failed":
        return copy.smtpReasonAuthFailed
      case "timeout":
        return copy.smtpReasonTimeout
      case "unreachable":
        return copy.smtpReasonUnreachable
      default:
        return copy.smtpReasonConnectionFailed
    }
  }

  async function call(body: Record<string, unknown>, kind: "save" | "test" | "clear") {
    setBusy(kind)
    setStatus(null)
    try {
      const response = await fetch("/api/admin/connectors/smtp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
      if (!response.ok) {
        setStatus({ tone: "error", text: copy.smtpSaveFailed })
        return
      }
      if (kind === "test") {
        const ok = data.ok === true
        setStatus({ tone: ok ? "ok" : "error", text: ok ? copy.smtpTestOk : `${copy.smtpTestFailed} ${reasonText(data.reason as string | undefined)}` })
        return
      }
      if (kind === "clear") {
        setFields(EMPTY_FIELDS)
        setSecretStored(false)
        setStatus({ tone: "ok", text: copy.smtpCleared })
        return
      }
      if (data.hasSecret === true) setSecretStored(true)
      setPassword("")
      const configured = data.configured === true
      if (configured) {
        setStatus({ tone: "ok", text: copy.smtpSaved })
      } else {
        const missing = Array.isArray(data.missing) ? (data.missing as string[]) : []
        const invalid = Array.isArray(data.invalid) ? (data.invalid as string[]) : []
        const parts: string[] = [copy.smtpSaveFailed]
        if (missing.length > 0) parts.push(`${copy.smtpMissingFields}: ${missing.join(", ")}`)
        if (invalid.length > 0) parts.push(`${copy.smtpInvalidFields}: ${invalid.join(", ")}`)
        setStatus({ tone: "error", text: parts.join(" ") })
      }
    } catch {
      setStatus({ tone: "error", text: copy.smtpSaveFailed })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="mt-8" aria-labelledby="smtp-connector">
      <h2 id="smtp-connector" className="text-sm font-bold">{copy.smtpFormTitle}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{copy.smtpFormIntro}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sourceLabel}</p>

      <form
        className="paper mt-3 space-y-4 p-4"
        onSubmit={(event) => {
          event.preventDefault()
          void call({ action: "save", fields, password: password || undefined }, "save")
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="smtp-host">{copy.smtpFieldHost}</Label>
            <Input id="smtp-host" value={fields.host} onChange={(e) => set("host", e.target.value)} autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-port">{copy.smtpFieldPort}</Label>
            <Input id="smtp-port" value={fields.port} onChange={(e) => set("port", e.target.value)} inputMode="numeric" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-secure">{copy.smtpFieldSecure}</Label>
            <Input id="smtp-secure" value={fields.secure} onChange={(e) => set("secure", e.target.value)} placeholder="true / false" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-from">{copy.smtpFieldFrom}</Label>
            <Input id="smtp-from" type="email" value={fields.from} onChange={(e) => set("from", e.target.value)} autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-user">{copy.smtpFieldUser}</Label>
            <Input id="smtp-user" value={fields.user} onChange={(e) => set("user", e.target.value)} autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-password">{copy.smtpFieldPassword}</Label>
            <Input
              id="smtp-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={secretStored ? copy.smtpSecretStored : copy.smtpSecretMissing}
              autoComplete="new-password"
            />
            <p className="text-xs text-muted-foreground">{copy.smtpPasswordKept}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-helo">{copy.smtpFieldHelo}</Label>
            <Input id="smtp-helo" value={fields.heloName} onChange={(e) => set("heloName", e.target.value)} autoComplete="off" />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy !== null}>
            {busy === "save" ? copy.smtpSaving : copy.smtpSave}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void call({ action: "test", fields, password: password || undefined }, "test")}
          >
            {busy === "test" ? copy.smtpTesting : copy.smtpTest}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={busy !== null}
            onClick={() => void call({ action: "clear" }, "clear")}
          >
            {copy.smtpClear}
          </Button>
        </div>

        {status ? (
          <p
            role="status"
            className={`text-sm ${status.tone === "ok" ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}`}
          >
            {status.text}
          </p>
        ) : null}
      </form>
    </section>
  )
}
