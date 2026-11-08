"use client"

import { useCallback, useState } from "react"
import { AlertCircle, Bot, Loader2, Route } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/lib/i18n/language-context"
import type { Locale } from "@/lib/i18n/dictionaries"
import { operatingAgentsCopy, type OperatingAgentsCopy } from "@/lib/horizon/ai/ui-copy"

type PanelState = "idle" | "loading" | "ready" | "error" | "schema"

type OperatingAgentCard = {
  id: string
  version: string
  name: Record<Locale, string>
  role: Record<Locale, string>
  scope: Record<Locale, string>
  operations: string[]
  products: string[]
  refusals: string[]
  evidenceRequired: boolean
  approval: "required"
}

type Routed = { agentId: string; intent: string; duplicate: boolean }

/**
 * HORIZON AI — the operating-agent panel.
 *
 * A thin read/write surface over the shared `/api/horizon/ai/agents` route: it
 * publishes the roster (who exists, what each may do, what each must never do) and
 * lets an operator route one request to an agent. It owns no state beyond the
 * panel itself — the roster is read from the registry the execution path enforces,
 * and routing creates an `awaiting_approval` run through the existing Agent Runs
 * Engine, so nothing is executed or spent here.
 */
export function OperatingAgentsPanel() {
  const { locale } = useLanguage()
  const currentLocale: Locale = locale === "de" ? "de" : "bg"
  const copy: OperatingAgentsCopy = operatingAgentsCopy[currentLocale]

  const [open, setOpen] = useState(false)
  const [state, setState] = useState<PanelState>("idle")
  const [agents, setAgents] = useState<OperatingAgentCard[]>([])
  const [focus, setFocus] = useState("")
  const [product, setProduct] = useState<"all" | "one" | "business">("all")
  const [routing, setRouting] = useState(false)
  const [routed, setRouted] = useState<Routed | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const productLabel = useCallback(
    (value: string): string =>
      value === "one" ? copy.productOne : value === "business" ? copy.productBusiness : value,
    [copy],
  )

  const loadRoster = useCallback(async () => {
    setState("loading")
    try {
      const response = await fetch("/api/horizon/ai/agents", { credentials: "same-origin" })
      const body = (await response.json().catch(() => ({}))) as { agents?: OperatingAgentCard[] }
      if (response.status === 503) {
        setState("schema")
        return
      }
      if (!response.ok) {
        setState("error")
        return
      }
      setAgents(body.agents ?? [])
      setState("ready")
    } catch {
      setState("error")
    }
  }, [])

  const toggle = useCallback(() => {
    setOpen((wasOpen) => {
      const next = !wasOpen
      if (next && state === "idle") void loadRoster()
      return next
    })
  }, [state, loadRoster])

  const route = useCallback(async () => {
    const trimmed = focus.trim()
    if (trimmed.length < 3 || routing) return
    setRouting(true)
    setRouted(null)
    setNotice(null)
    setError(null)
    try {
      const response = await fetch("/api/horizon/ai/agents", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ focus: trimmed, product: product === "all" ? undefined : product }),
      })
      const body = (await response.json().catch(() => ({}))) as { code?: string; agentId?: string; intent?: string; duplicate?: boolean }
      if (response.ok) {
        setRouted({ agentId: body.agentId ?? "", intent: body.intent ?? "", duplicate: Boolean(body.duplicate) })
        setNotice(copy.routeSuccess)
        setFocus("")
        return
      }
      if (response.status === 429) setError(copy.routeRateLimited)
      else if (response.status === 503) setError(copy.routeUnavailable)
      else setError(copy.routeFailed)
    } catch {
      setError(copy.routeFailed)
    } finally {
      setRouting(false)
    }
  }, [focus, routing, product, copy])

  return (
    <section className="mt-6 rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bot className="size-5 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold">{copy.title}</h2>
        </div>
        <Button size="sm" variant="outline" onClick={toggle} aria-expanded={open}>
          {open ? copy.hide : copy.show}
        </Button>
      </div>

      {open ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm leading-6 text-muted-foreground">{copy.intro}</p>

          <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
            <div className="flex items-center gap-2">
              <Route className="size-4 text-primary" aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.routeTitle}</h3>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{copy.routeHint}</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input
                value={focus}
                onChange={(event) => setFocus(event.target.value)}
                placeholder={copy.routePlaceholder}
                aria-label={copy.routeTitle}
                maxLength={2000}
                className="flex-1"
              />
              <select
                value={product}
                onChange={(event) => setProduct(event.target.value as typeof product)}
                aria-label={copy.labelProducts}
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="all">{copy.routeProductAll}</option>
                <option value="one">{copy.productOne}</option>
                <option value="business">{copy.productBusiness}</option>
              </select>
              <Button size="sm" onClick={() => void route()} disabled={routing || focus.trim().length < 3}>
                {routing ? <Loader2 className="mr-1 size-3 animate-spin" /> : null}
                {routing ? copy.routeBusy : copy.routeButton}
              </Button>
            </div>
            {notice ? (
              <p role="status" className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">
                {notice}
                {routed?.agentId ? ` · ${copy.routeRoutedTo}: ${routed.agentId}` : ""}
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>
            ) : null}
          </div>

          {state === "loading" ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {copy.loading}
            </div>
          ) : null}
          {state === "schema" ? (
            <div role="status" className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-6 text-amber-900 dark:text-amber-100">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <p>{copy.schema}</p>
            </div>
          ) : null}
          {state === "error" ? (
            <div role="alert" className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm leading-6 text-destructive">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <p>{copy.error}</p>
            </div>
          ) : null}
          {state === "ready" && agents.length === 0 ? (
            <p className="text-sm text-muted-foreground">{copy.empty}</p>
          ) : null}

          {state === "ready" && agents.length > 0 ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {agents.map((agent) => (
                <article key={agent.id} className="rounded-xl border border-border/70 bg-background/60 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{agent.name[currentLocale]}</h3>
                    <span className="rounded-full border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {agent.id} · {copy.labelVersion} {agent.version}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{copy.labelRole}: </span>
                    {agent.role[currentLocale]}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{copy.labelScope}: </span>
                    {agent.scope[currentLocale]}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1">
                    {agent.products.map((value) => (
                      <span key={value} className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                        {productLabel(value)}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{copy.labelOperations}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {agent.operations.map((operation) => (
                        <span key={operation} className="rounded-full border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {operation}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{copy.labelRefusals}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {agent.refusals.map((refusal) => (
                        <span key={refusal} className="rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 font-mono text-[11px] text-destructive">
                          {refusal}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] text-muted-foreground">
                    {copy.labelEvidence}: {agent.evidenceRequired ? copy.evidenceRequired : "—"} · {copy.labelApproval}: {copy.approvalRequired}
                  </p>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
