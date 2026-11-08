import Link from "next/link"
import { AlertTriangle, ArrowRight, Clock3, FileText, ListChecks, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { localizedPath } from "@/lib/i18n/routing"
import type { Locale } from "@/lib/i18n/dictionaries"
import { controlTowerCopy, type ControlTowerCopy } from "@/lib/control-tower/copy"
import type {
  AttentionItem,
  ControlTowerSection,
  ControlTowerViewModel,
} from "@/lib/control-tower/view-model"

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info"

function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: BadgeTone }) {
  const styles: Record<BadgeTone, string> = {
    neutral: "border-border bg-muted/40 text-muted-foreground",
    success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    warning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    danger: "border-destructive/30 bg-destructive/10 text-destructive",
    info: "border-primary/30 bg-primary/10 text-primary",
  }
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[tone]}`}>{children}</span>
}

/**
 * The Control Tower, rendered from the view model.
 *
 * Server component: it receives the assembled model and only presents it. Every
 * section distinguishes "ready", "empty" and "unavailable" — an unavailable
 * source is named as such, never drawn as an empty list, so the tower never
 * implies coverage it did not have.
 */

function SectionFrame({
  title,
  state,
  copy,
  children,
}: {
  title: string
  state: ControlTowerSection<unknown>["state"]
  copy: ControlTowerCopy
  children: React.ReactNode
}) {
  const stateLabel = state === "ready" ? copy.stateReady : state === "empty" ? copy.stateEmpty : copy.stateUnavailable
  const tone = state === "ready" ? "success" : state === "empty" ? "neutral" : "warning"
  return (
    <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_8px_30px_-24px_hsl(var(--foreground)/.35)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-base font-semibold tracking-tight sm:text-lg">{title}</h2>
        <Badge tone={tone}>{stateLabel}</Badge>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function attentionIcon(kind: AttentionItem["kind"]) {
  if (kind === "approval") return <Sparkles className="size-4 text-primary" />
  if (kind === "deadline") return <Clock3 className="size-4 text-amber-600" />
  return <FileText className="size-4 text-muted-foreground" />
}

export function ControlTower({ model }: { model: ControlTowerViewModel }) {
  const copy = controlTowerCopy[model.locale as Locale]
  const l = (path: string) => localizedPath(path, model.locale as Locale)

  const attentionEmpty =
    model.deadlines.state === "unavailable" || model.documents.state === "unavailable" || model.approvals.state === "unavailable"
      ? copy.attentionUnavailable
      : copy.attentionEmpty

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{copy.eyebrow}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{copy.title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{copy.greeting(model.firstName)} {copy.intro}</p>
      </header>

      <section className="mb-8 rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-primary" />
          <h2 className="text-base font-semibold tracking-tight">{copy.attentionHeading}</h2>
        </div>
        {model.attention.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{attentionEmpty}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {model.attention.slice(0, 8).map((item) => (
              <li key={`${item.kind}:${item.id}`}>
                <Link href={item.href} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 px-4 py-3 text-sm hover:border-primary/40">
                  <span className="flex items-center gap-3">
                    {attentionIcon(item.kind)}
                    <span className="font-medium">{item.title}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionFrame title={copy.personalHeading} state={model.personalCases.state} copy={copy}>
          {model.personalCases.state === "ready" ? (
            <ul className="space-y-2">
              {model.personalCases.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="font-medium">{item.title}</span>
                  <Badge tone="info">{item.status}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{model.personalCases.state === "empty" ? copy.emptyCases : copy.stateUnavailable}</p>
          )}
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href={l("/dashboard")}>{copy.personalOpen}</Link>
          </Button>
        </SectionFrame>

        <SectionFrame title={copy.businessHeading} state={model.businessCases.state} copy={copy}>
          {!model.hasBusinessProfile ? (
            <p className="text-sm text-muted-foreground">{copy.businessMissing}</p>
          ) : model.businessCases.state === "ready" ? (
            <ul className="space-y-2">
              {model.businessCases.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="font-medium">{item.title}</span>
                  <Badge tone="info">{item.status}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{model.businessCases.state === "empty" ? copy.emptyCases : copy.stateUnavailable}</p>
          )}
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href={l("/business")}>{copy.businessOpen}</Link>
          </Button>
        </SectionFrame>

        <SectionFrame title={copy.deadlinesHeading} state={model.deadlines.state} copy={copy}>
          {model.deadlines.state === "ready" ? (
            <ul className="space-y-2">
              {model.deadlines.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="font-medium">{item.title}</span>
                  <span className="text-xs text-muted-foreground">{item.dueAt ?? "—"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{model.deadlines.state === "empty" ? copy.emptyDeadlines : copy.stateUnavailable}</p>
          )}
        </SectionFrame>

        <SectionFrame title={copy.documentsHeading} state={model.documents.state} copy={copy}>
          {model.documents.state === "ready" ? (
            <ul className="space-y-2">
              {model.documents.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{item.filename}</span>
                  {item.processingStatus === "needs_review" ? <Badge tone="warning">{copy.reviewBadge}</Badge> : <Badge tone="neutral">{item.processingStatus}</Badge>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{model.documents.state === "empty" ? copy.emptyDocuments : copy.stateUnavailable}</p>
          )}
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href={l("/documents")}>{copy.openDocuments}</Link>
          </Button>
        </SectionFrame>

        <SectionFrame title={copy.runsHeading} state={model.runs.state} copy={copy}>
          {model.runs.state === "ready" ? (
            <ul className="space-y-2">
              {model.runs.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{item.objective}</span>
                  <Badge tone={item.status === "completed" ? "success" : item.status === "failed" ? "danger" : "info"}>{item.status}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{model.runs.state === "empty" ? copy.emptyRuns : copy.stateUnavailable}</p>
          )}
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href={l("/runs")}>{copy.openRuns}</Link>
          </Button>
        </SectionFrame>

        <SectionFrame title={copy.approvalsHeading} state={model.approvals.state} copy={copy}>
          {model.awaitingApprovalCount !== null && model.awaitingApprovalCount > 0 ? (
            <p className="mb-3 text-sm text-muted-foreground">
              <ListChecks className="mr-2 inline size-4" />
              {copy.awaitingBadge}: <span className="font-semibold text-foreground">{model.awaitingApprovalCount}</span>
            </p>
          ) : null}
          {model.approvals.state === "ready" ? (
            <ul className="space-y-2">
              {model.approvals.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="font-medium">{item.summary}</span>
                  <Badge tone="warning">{copy.awaitingBadge}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{model.approvals.state === "empty" ? copy.emptyApprovals : copy.stateUnavailable}</p>
          )}
        </SectionFrame>
      </div>
    </div>
  )
}
