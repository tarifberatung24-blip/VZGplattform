import Link from "next/link"
import { AlertTriangle, ArrowRight, Bell, CalendarClock, CheckCircle2, Clock3, FileSignature, FileText, History, ListChecks, TrendingUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DeskCard, DeskSectionHeader, DeskStatusBadge } from "@/components/ui/desk"
import { localizedPath } from "@/lib/i18n/routing"
import type { Locale } from "@/lib/i18n/dictionaries"
import { controlTowerCopy, type ControlTowerCopy } from "@/lib/control-tower/copy"
import type { AttentionItem, ControlTowerSection, ControlTowerViewModel } from "@/lib/control-tower/view-model"
import { GERMANY_BENCHMARKS, formatEurRange } from "@/lib/roi/germany-benchmarks"
import { renderNotification } from "@/lib/notifications/copy"
import type { NotificationKind } from "@/lib/notifications/rules"
import { RunDecisionButtons } from "@/components/control-tower/run-decision-buttons"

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

function SectionFrame({
  title,
  icon,
  state,
  copy,
  children,
  action,
}: {
  title: string
  icon: React.ReactNode
  state: ControlTowerSection<unknown>["state"]
  copy: ControlTowerCopy
  children: React.ReactNode
  action?: { href: string; label: string }
}) {
  const stateLabel = state === "ready" ? copy.stateReady : state === "empty" ? copy.stateEmpty : copy.stateUnavailable
  const tone = state === "ready" ? "success" : state === "empty" ? "neutral" : "warning"
  return (
    <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_8px_30px_-24px_hsl(var(--foreground)/.35)]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{icon}</span>
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        </div>
        <Badge tone={tone}>{stateLabel}</Badge>
      </div>
      <div className="mt-4">{children}</div>
      {action ? (
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </section>
  )
}

function attentionIcon(kind: AttentionItem["kind"]) {
  if (kind === "approval") return <ListChecks className="size-4 text-primary" />
  if (kind === "deadline") return <Clock3 className="size-4 text-amber-600" />
  return <FileText className="size-4 text-muted-foreground" />
}

function statusLabel(status: string, copy: ControlTowerCopy): string {
  return copy.statusLabels[status] ?? status
}

function statusTone(status: string): BadgeTone {
  if (status === "completed" || status === "done" || status === "processed" || status === "approved" || status === "action_ready") return "success"
  if (status === "failed" || status === "cancelled") return "danger"
  if (status === "needs_review" || status === "awaiting_approval" || status === "due" || status === "open" || status === "draft_ready") return "warning"
  return "info"
}

function groupRuns<T extends { status: string }>(items: T[]) {
  const inProgress = items.filter((i) => ["pending", "queued", "running", "awaiting_approval"].includes(i.status))
  const completed = items.filter((i) => i.status === "completed")
  const attention = items.filter((i) => ["failed", "cancelled"].includes(i.status))
  const other = items.filter((i) => !inProgress.includes(i) && !completed.includes(i) && !attention.includes(i))
  return { attention, inProgress, upcoming: other, completed }
}

function formatTimestamp(value: string, locale: "bg" | "de"): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }).format(date)
}

function EmptyState({ text, action }: { text: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-lg border border-dashed border-border/70 px-4 py-4">
      <p className="text-sm text-muted-foreground">{text}</p>
      {action ? (
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  )
}

export function ControlTower({ model }: { model: ControlTowerViewModel }) {
  const copy = controlTowerCopy[model.locale as Locale]
  const l = (path: string) => localizedPath(path, model.locale as Locale)
  const locale = model.locale as "bg" | "de"
  const groupedRuns = groupRuns(model.runs.items)
  const openDeadlines = model.deadlines.items.filter((d) => d.status === "open" || d.status === "due")
  const closedDeadlines = model.deadlines.items.filter((d) => d.status !== "open" && d.status !== "due")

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
          <h2 className="text-base font-semibold tracking-tight">{copy.needsAttention}</h2>
          {model.attention.length > 0 ? <Badge tone="warning">{model.attention.length}</Badge> : null}
        </div>
        {model.attention.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{attentionEmpty}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {model.attention.slice(0, 8).map((item) => (
              <li key={`${item.kind}:${item.id}`}>
                <Link href={item.href} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/70 px-4 py-3 text-sm hover:border-primary/40">
                  <span className="flex min-w-0 items-center gap-3">
                    {attentionIcon(item.kind)}
                    <span className="min-w-0 truncate font-medium">{item.title}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone={item.kind === "approval" ? "warning" : item.kind === "deadline" ? "danger" : "info"}>
                      {item.kind === "approval" ? copy.awaitingBadge : item.kind === "deadline" ? copy.statusLabels.due : copy.reviewBadge}
                    </Badge>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {model.approvals.state === "ready" ? (
        <section className="mb-8 rounded-2xl border border-border/80 bg-card p-5 shadow-[0_8px_30px_-24px_hsl(var(--foreground)/.35)]">
          <div className="flex items-center gap-2">
            <ListChecks className="size-4 text-primary" />
            <h2 className="text-base font-semibold tracking-tight">{copy.approvalsHeading}</h2>
            <Badge tone="warning">{model.approvals.items.length}</Badge>
          </div>
          <ul className="mt-4 space-y-2">
            {model.approvals.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0 truncate font-medium">{item.summary}</span>
                <RunDecisionButtons
                  runId={item.runId}
                  labels={{ approve: copy.approvalApprove, reject: copy.approvalReject, working: copy.approvalWorking, failed: copy.approvalFailed }}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {model.showWelcomeDesk ? (
      <DeskCard className="mb-8">
        <DeskSectionHeader
          title={copy.nextActionsHeading}
          count={model.nextActions.state === "ready" ? model.nextActions.items.length : undefined}
        />
        <div className="p-4">
          {model.nextActions.state === "unavailable" ? (
            <p role="status" className="text-sm text-slate-600">{copy.nextActionsUnavailable}</p>
          ) : model.nextActions.state === "empty" ? (
            <p className="text-sm text-slate-500">{copy.nextActionsEmpty}</p>
          ) : (
            <ul className="space-y-2">
              {model.nextActions.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={l(item.href)}
                    aria-label={`${copy.nextActionLabels[item.copyKey]}, ${copy.nextActionPriority(item.priority)}`}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/40 focus-visible:ring-offset-2"
                  >
                    <span className="min-w-0 truncate font-medium">{copy.nextActionLabels[item.copyKey]}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <DeskStatusBadge tone={item.priority === 1 ? "danger" : item.priority === 2 ? "warning" : "neutral"}>
                        {copy.nextActionPriority(item.priority)}
                      </DeskStatusBadge>
                      <ArrowRight className="size-4 text-slate-500" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DeskCard>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionFrame title={copy.inProgress} icon={<Clock3 className="size-4" />} state={model.runs.state} copy={copy} action={{ href: l("/business"), label: copy.openRuns }}>
          {model.runs.state === "unavailable" ? (
            <p className="text-sm text-muted-foreground">{copy.stateUnavailable}</p>
          ) : groupedRuns.inProgress.length === 0 && groupedRuns.attention.length === 0 ? (
            <EmptyState text={copy.emptyRuns} action={{ href: l("/business"), label: copy.runsAction }} />
          ) : (
            <div className="space-y-3">
              {groupedRuns.attention.length > 0 ? (
                <ul className="space-y-2">
                  {groupedRuns.attention.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm">
                      <span className="truncate font-medium">{item.objective}</span>
                      <Badge tone={statusTone(item.status)}>{statusLabel(item.status, copy)}</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
              {groupedRuns.inProgress.length > 0 ? (
                <ul className="space-y-2">
                  {groupedRuns.inProgress.slice(0, 5).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                      <span className="truncate font-medium">{item.objective}</span>
                      <Badge tone={statusTone(item.status)}>{statusLabel(item.status, copy)}</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        </SectionFrame>

        <SectionFrame title={copy.upcoming} icon={<CalendarClock className="size-4" />} state={model.deadlines.state} copy={copy} action={{ href: l("/dashboard"), label: copy.deadlinesAction }}>
          {model.deadlines.state === "unavailable" ? (
            <p className="text-sm text-muted-foreground">{copy.stateUnavailable}</p>
          ) : openDeadlines.length === 0 ? (
            <EmptyState text={copy.emptyDeadlines} action={{ href: l("/dashboard"), label: copy.deadlinesAction }} />
          ) : (
            <ul className="space-y-2">
              {openDeadlines.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.dueAt ?? "—"}</p>
                  </div>
                  <Badge tone={statusTone(item.status)}>{statusLabel(item.status, copy)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionFrame>

        <SectionFrame title={copy.personalHeading} icon={<FileText className="size-4" />} state={model.personalCases.state} copy={copy} action={{ href: l("/dashboard"), label: copy.personalOpen }}>
          {model.personalCases.state === "ready" ? (
            <ul className="space-y-2">
              {model.personalCases.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{item.title}</span>
                  <Badge tone={statusTone(item.status)}>{statusLabel(item.status, copy)}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState text={model.personalCases.state === "empty" ? copy.emptyCases : copy.stateUnavailable} action={{ href: l("/dashboard"), label: copy.personalOpen }} />
          )}
        </SectionFrame>

        <SectionFrame title={copy.businessHeading} icon={<ListChecks className="size-4" />} state={model.businessCases.state} copy={copy} action={{ href: l("/business"), label: copy.businessOpen }}>
          {!model.hasBusinessProfile ? (
            <EmptyState text={copy.businessMissing} action={{ href: l("/business"), label: copy.businessOpen }} />
          ) : model.businessCases.state === "ready" ? (
            <ul className="space-y-2">
              {model.businessCases.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{item.title}</span>
                  <Badge tone={statusTone(item.status)}>{statusLabel(item.status, copy)}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState text={model.businessCases.state === "empty" ? copy.emptyCases : copy.stateUnavailable} action={{ href: l("/business"), label: copy.businessOpen }} />
          )}
        </SectionFrame>

        <SectionFrame title={copy.documentsHeading} icon={<FileText className="size-4" />} state={model.documents.state} copy={copy} action={{ href: l("/documents"), label: copy.openDocuments }}>
          {model.documents.state === "ready" ? (
            <ul className="space-y-2">
              {model.documents.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{item.filename}</span>
                  <Badge tone={statusTone(item.processingStatus)}>{statusLabel(item.processingStatus, copy)}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState text={model.documents.state === "empty" ? copy.emptyDocuments : copy.stateUnavailable} action={{ href: l("/documents"), label: copy.documentsAction }} />
          )}
        </SectionFrame>

        <SectionFrame title={copy.contractsHeading} icon={<FileSignature className="size-4" />} state={model.contracts.state} copy={copy} action={{ href: l("/vertraege"), label: copy.openContracts }}>
          {model.contracts.state === "ready" ? (
            <ul className="space-y-2">
              {model.contracts.items.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[item.providerName, item.cancellationDeadline ? `${copy.cancellationDeadlineLabel}: ${item.cancellationDeadline}` : null].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  <Badge tone={statusTone(item.status)}>{statusLabel(item.status, copy)}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState text={model.contracts.state === "empty" ? copy.emptyContracts : copy.stateUnavailable} action={{ href: l("/vertraege"), label: copy.openContracts }} />
          )}
        </SectionFrame>

        <SectionFrame title={copy.notificationsHeading} icon={<Bell className="size-4" />} state={model.notifications.state} copy={copy}>
          {model.notifications.state === "ready" ? (
            <ul className="space-y-2">
              {model.notifications.items.map((item) => {
                // A kind this build does not know renders nothing rather than an empty row.
                const rendered = renderNotification(item.kind as NotificationKind, item.payload, locale) as ReturnType<typeof renderNotification> | undefined
                if (!rendered) return null
                return (
                  <li key={item.id}>
                    <Link href={rendered.href} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm hover:border-primary/40">
                      <span className="min-w-0 truncate font-medium">{rendered.title}</span>
                      {item.readAt === null ? <Badge tone="info">{copy.unreadBadge}</Badge> : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState text={model.notifications.state === "empty" ? copy.emptyNotifications : copy.stateUnavailable} />
          )}
        </SectionFrame>

                <SectionFrame title={copy.completed} icon={<CheckCircle2 className="size-4" />} state={model.runs.state} copy={copy} action={{ href: l("/business"), label: copy.openRuns }}>
          {model.runs.state === "unavailable" ? (
            <p className="text-sm text-muted-foreground">{copy.stateUnavailable}</p>
          ) : groupedRuns.completed.length === 0 && closedDeadlines.length === 0 ? (
            <EmptyState text={copy.noItems} />
          ) : (
            <ul className="space-y-2">
              {groupedRuns.completed.slice(0, 4).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{item.objective}</span>
                  <Badge tone="success">{statusLabel(item.status, copy)}</Badge>
                </li>
              ))}
              {closedDeadlines.slice(0, 3).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{item.title}</span>
                  <Badge tone="neutral">{statusLabel(item.status, copy)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionFrame>
      </div>

      <section className="mt-6 rounded-2xl border border-border/80 bg-card p-5">
        <div className="flex items-center gap-2">
          <History className="size-4 text-muted-foreground" />
          <h2 className="text-base font-semibold tracking-tight">{copy.historyHeading}</h2>
        </div>
        {model.history.state === "ready" ? (
          <ol className="mt-4 space-y-2 border-l border-border/70 pl-4">
            {model.history.items.map((item) => (
              <li key={item.id} className="text-sm">
                <p className="font-medium">{copy.historyActions[item.action] ?? copy.historyFallback}</p>
                <p className="text-xs text-muted-foreground">
                  <time dateTime={item.createdAt}>{formatTimestamp(item.createdAt, locale)}</time>
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{model.history.state === "empty" ? copy.emptyHistory : copy.stateUnavailable}</p>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-border/80 bg-card p-5">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-primary" />
          <h2 className="text-base font-semibold tracking-tight">{copy.riskIndicators}</h2>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{copy.benchmarkNote}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-border/60 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.delayCost.title[locale]}</p>
            <p className="mt-1 text-lg font-semibold tracking-tight">{formatEurRange(GERMANY_BENCHMARKS.delayCost.minEur, GERMANY_BENCHMARKS.delayCost.maxEur)} <span className="text-sm font-normal text-muted-foreground">{GERMANY_BENCHMARKS.delayCost.unit[locale]}</span></p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{GERMANY_BENCHMARKS.delayCost.note[locale]}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">{copy.benchmarkSource}: {GERMANY_BENCHMARKS.delayCost.source.label} ({GERMANY_BENCHMARKS.delayCost.source.date})</p>
          </div>
          <div className="rounded-lg border border-border/60 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.energySpread.title[locale]}</p>
            <p className="mt-1 text-lg font-semibold tracking-tight">{formatEurRange(GERMANY_BENCHMARKS.energySpread.minEur, GERMANY_BENCHMARKS.energySpread.maxEur)} <span className="text-sm font-normal text-muted-foreground">{GERMANY_BENCHMARKS.energySpread.unit[locale]}</span></p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{GERMANY_BENCHMARKS.energySpread.note[locale]}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">{copy.benchmarkSource}: {GERMANY_BENCHMARKS.energySpread.source.label} ({GERMANY_BENCHMARKS.energySpread.source.date})</p>
          </div>
          <div className="rounded-lg border border-border/60 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.integrationSubsidy.title[locale]}</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{GERMANY_BENCHMARKS.integrationSubsidy.rule[locale]}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">{copy.benchmarkSource}: {GERMANY_BENCHMARKS.integrationSubsidy.source.label} ({GERMANY_BENCHMARKS.integrationSubsidy.source.date})</p>
          </div>
          <div className="rounded-lg border border-border/60 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.paperSignature.title[locale]}</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{GERMANY_BENCHMARKS.paperSignature.rule[locale]}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">{copy.benchmarkSource}: {GERMANY_BENCHMARKS.paperSignature.source.label} ({GERMANY_BENCHMARKS.paperSignature.source.date})</p>
          </div>
        </div>
      </section>
    </div>
  )
}
