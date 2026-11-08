"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, CheckCircle2, Database, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { Locale } from "@/lib/i18n/dictionaries"
import type { SentinelSnapshot } from "@/lib/horizon/sentinel/contract"
import { useLanguage } from "@/lib/i18n/language-context"

export function SentinelWorkspace({ locale }: { locale: Locale }) {
  const { t } = useLanguage()
  const [snapshot, setSnapshot] = useState<SentinelSnapshot | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "error">("loading")

  async function load() {
    setState("loading")
    try {
      const response = await fetch("/api/horizon/sentinel", { cache: "no-store" })
      if (!response.ok) throw new Error("SENTINEL_REQUEST_FAILED")
      const payload = (await response.json()) as { snapshot: SentinelSnapshot }
      setSnapshot(payload.snapshot)
      setState("ready")
    } catch {
      setState("error")
    }
  }

  useEffect(() => { void load() }, [])

  const copy = t.sentinel
  return <main className="min-h-[calc(100svh-4rem)] bg-background px-4 pb-24 pt-6 text-foreground sm:px-6 lg:px-8">
    <div className="mx-auto max-w-[1280px]">
      <header className="flex flex-col justify-between gap-5 border-b border-border/70 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{copy.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{copy.subtitle}</p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={state === "loading"}>
          <RefreshCw className={`mr-2 size-4 ${state === "loading" ? "animate-spin" : ""}`} />{copy.refresh}
        </Button>
      </header>

      {state === "error" ? <div role="alert" className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{copy.error}</div> : null}
      {state === "loading" ? <div className="grid gap-4 py-8 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-muted" />)}</div> : null}
      {snapshot && state === "ready" ? <>
        <div className="grid gap-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
          <Metric icon={ShieldCheck} title={copy.mode} value={copy.readOnly} detail={copy.noWrites} />
          <Metric icon={Database} title={copy.connector} value={copy.notConfigured} detail={copy.microsoftGraph} />
          <Metric icon={AlertTriangle} title={copy.findings} value={String(snapshot.findings.length)} detail={copy.notAssessed} />
          <Metric icon={LockKeyhole} title={copy.evidence} value={String(snapshot.evidence.sourceCount)} detail={copy.noEvidence} />
        </div>

        <section className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
          <Panel title={copy.connectTitle} eyebrow={copy.nextStep}>
            <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-6 text-amber-950 dark:text-amber-100">
              <p className="font-semibold">{copy.notConfigured}</p>
              <p className="mt-1">{copy.connectDescription}</p>
            </div>
            <div className="mt-5 space-y-3 text-sm">
              <Control label={copy.separateDataPlane} />
              <Control label={copy.readOnlyScopes} />
              <Control label={copy.humanReview} />
              <Control label={copy.noCustomerData} />
            </div>
          </Panel>
          <Panel title={copy.safetyTitle} eyebrow={copy.controls}>
            <div className="mt-5 space-y-3">
              <Control label={copy.externalWrites} />
              <Control label={copy.autonomousRemediation} />
              <Control label={copy.evidenceRequired} />
              <Control label={copy.tenantIsolation} />
            </div>
          </Panel>
        </section>

        <p className="mt-6 text-xs leading-5 text-muted-foreground">{copy.disclaimer} · {copy.version}: {snapshot.version} · {locale.toUpperCase()}</p>
      </> : null}
    </div>
  </main>
}

function Metric({ icon: Icon, title, value, detail }: { icon: typeof ShieldCheck; title: string; value: string; detail: string }) {
  return <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_8px_30px_-24px_hsl(var(--foreground)/.35)]"><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-muted-foreground">{title}</span><Icon className="size-4 text-primary" /></div><p className="mt-4 truncate text-2xl font-semibold tracking-tight">{value}</p><p className="mt-1 truncate text-xs text-muted-foreground">{detail}</p></div>
}

function Panel({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_8px_30px_-24px_hsl(var(--foreground)/.35)]"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p><h2 className="mt-2 text-lg font-semibold">{title}</h2>{children}</section>
}

function Control({ label }: { label: string }) {
  return <div className="flex items-center gap-3 rounded-xl border border-border/70 p-3 text-sm"><CheckCircle2 className="size-4 shrink-0 text-emerald-600" />{label}<Badge className="ml-auto" variant="secondary">OK</Badge></div>
}
