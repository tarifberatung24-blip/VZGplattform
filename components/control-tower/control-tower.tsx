import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Briefcase,
  CalendarClock,
  ChevronDown,
  Clock3,
  FileText,
  FolderOpen,
  History,
  ListChecks,
  Mail,
  TrendingUp,
  UserRound,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react"
import { pillClassName } from "@/components/ui/desk"
import { localizedPath } from "@/lib/i18n/routing"
import type { Locale } from "@/lib/i18n/dictionaries"
import { controlTowerCopy, type ControlTowerCopy } from "@/lib/control-tower/copy"
import type { AttentionItem, ControlTowerViewModel } from "@/lib/control-tower/view-model"
import { buildModules, type ModuleId, type TowerModule } from "@/lib/control-tower/modules"
import { GERMANY_BENCHMARKS, formatEurRange } from "@/lib/roi/germany-benchmarks"
import { renderNotification } from "@/lib/notifications/copy"
import type { NotificationKind } from "@/lib/notifications/rules"
import { berlinDateOnly } from "@/lib/welcome-desk/deadline-rules"
import { RunDecisionButtons } from "@/components/control-tower/run-decision-buttons"

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info"

/** Workspace pills (DESIGN.md): solid maroon for what is urgent, white glass otherwise; AA on the blush surface. */
function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: BadgeTone }) {
  const styles: Record<BadgeTone, string> = {
    neutral: "border border-white/70 bg-white/70 text-[color:var(--text)]",
    success: "bg-emerald-100 text-emerald-800",
    warning: "bg-[var(--accent)] text-white",
    danger: "bg-red-100 text-red-800",
    info: "bg-[var(--accent)] text-white",
  }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[tone]}`}>{children}</span>
}

const CARD = "border border-[color:var(--glass-border)] bg-[var(--glass)] shadow-[var(--shadow)] backdrop-blur-[20px] rounded-[var(--radius)]"
/** Body text on glass: the workspace text colour at 80% keeps AA (the raw --text-muted does not). */
const MUTED = "text-[color:var(--text)]/80"

const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  letters: Mail,
  deadlines: CalendarClock,
  documents: FileText,
  cases: FolderOpen,
  contracts: WalletCards,
  business: Briefcase,
  welcomeDesk: Users,
  account: UserRound,
}

const MORE_TOOLS = [
  { id: "inkasso", href: "/pruefung" },
  { id: "schufa", href: "/schufa" },
  { id: "taxes", href: "/steuer" },
  { id: "vollmacht", href: "/konto/vollmacht" },
  { id: "email", href: "/konto/integrationen/email" },
  { id: "forum", href: "/forum" },
  { id: "dashboard", href: "/dashboard" },
] as const

const ATTENTION_LIMIT = 5
const TAP = "min-h-11"

function attentionIcon(kind: AttentionItem["kind"]) {
  if (kind === "approval") return <ListChecks className="size-5 shrink-0 text-white" aria-hidden="true" />
  if (kind === "deadline") return <Clock3 className="size-5 shrink-0 text-white" aria-hidden="true" />
  return <FileText className="size-5 shrink-0 text-white" aria-hidden="true" />
}

function statusLabel(status: string, copy: ControlTowerCopy): string {
  return copy.statusLabels[status] ?? status
}

function formatTimestamp(value: string, locale: "bg" | "de"): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }).format(date)
}

function ModuleCard({ module, model, copy, l }: { module: TowerModule; model: ControlTowerViewModel; copy: ControlTowerCopy; l: (path: string) => string }) {
  const text = copy.modules[module.id]
  const Icon = MODULE_ICONS[module.id]
  const empty = module.state === "empty" && module.id !== "account"
  const welcomeDeskPreviews = module.id === "welcomeDesk" ? model.nextActions.items.slice(0, 3) : []

  if (module.needsSetup) {
    return (
      <article className={`flex flex-col ${CARD} border-dashed p-5`}>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/60 text-[color:var(--text)]"><Icon className="size-5" aria-hidden="true" /></span>
          <h3 className="text-base font-semibold tracking-tight">{text.title}</h3>
        </div>
        <p className={`mt-3 text-sm leading-6 ${MUTED}`}>{copy.businessSetupText}</p>
        <Link href={l(module.href)} className={`mt-auto inline-flex ${TAP} items-center gap-1 pt-3 text-sm font-semibold text-[color:var(--accent)] underline-offset-4 hover:underline`}>
          {copy.businessSetupAction}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </article>
    )
  }

  return (
    <article className={`flex flex-col ${CARD} p-5`}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-white/70 text-[color:var(--accent)]"><Icon className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold tracking-tight">{text.title}</h3>
          <p className={`text-sm leading-5 ${MUTED}`}>{text.description}</p>
        </div>
      </div>

      {module.counts.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {module.counts.map((count) => (
            <Badge key={count.key} tone={count.urgent ? "warning" : "neutral"}>{copy.moduleCounts[count.key](count.value)}</Badge>
          ))}
        </div>
      ) : null}

      {module.previews.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {module.previews.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{item.title}</span>
              {item.status ? <span className={`shrink-0 text-xs ${MUTED}`}>{statusLabel(item.status, copy)}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}

      {welcomeDeskPreviews.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {welcomeDeskPreviews.map((item) => (
            <li key={item.id}>
              <Link href={l(item.href)} className={`flex ${TAP} items-center justify-between gap-3 rounded-lg px-2 text-sm hover:bg-white/50`}>
                <span className="min-w-0 truncate">{copy.nextActionLabels[item.copyKey]}</span>
                <ArrowRight className={`size-4 shrink-0 ${MUTED}`} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {module.state === "unavailable" ? (
        <p role="status" className={`mt-3 text-sm ${MUTED}`}>{copy.stateUnavailable}</p>
      ) : empty ? (
        <p className={`mt-3 text-sm ${MUTED}`}>{text.emptyText}</p>
      ) : null}

      <div className="mt-auto pt-4">
        <Link href={l(module.href)} className={pillClassName(empty ? "glass" : "accent", "w-full justify-between")}>
          {empty ? text.emptyAction : text.action}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}

export function ControlTower({ model }: { model: ControlTowerViewModel }) {
  const copy = controlTowerCopy[model.locale as Locale]
  const l = (path: string) => localizedPath(path, model.locale as Locale)
  const locale = model.locale as "bg" | "de"
  const modules = buildModules(model, berlinDateOnly(new Date()))
  const hasApprovals = model.approvals.state === "ready"
  const attention = model.attention.slice(0, ATTENTION_LIMIT)
  const hiddenAttention = model.attention.length - attention.length
  const notifications = model.notifications.items
    .map((item) => ({ item, rendered: renderNotification(item.kind as NotificationKind, item.payload, locale) as ReturnType<typeof renderNotification> | undefined }))
    .filter((entry): entry is { item: typeof entry.item; rendered: ReturnType<typeof renderNotification> } => entry.rendered !== undefined)
  const unread = notifications.filter((entry) => entry.item.readAt === null)
  const history = model.history.items

  const attentionEmpty =
    model.deadlines.state === "unavailable" || model.documents.state === "unavailable" || model.approvals.state === "unavailable"
      ? copy.attentionUnavailable
      : copy.todayEmpty

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">{copy.eyebrow}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[color:var(--text)] sm:text-3xl">{copy.greeting(model.firstName)}</h1>
        <p className={`mt-2 max-w-2xl text-sm leading-6 ${MUTED}`}>{copy.intro}</p>
      </header>

      <section aria-labelledby="ct-today" className="mb-6 rounded-[var(--radius)] bg-[var(--accent)] p-4 text-white shadow-[var(--shadow)] sm:p-6">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-5 text-white" aria-hidden="true" />
          <h2 id="ct-today" className="text-lg font-semibold tracking-tight">{copy.todayHeading}</h2>
          {model.attention.length > 0 ? <Badge tone="neutral">{model.attention.length}</Badge> : null}
        </div>
        {attention.length === 0 ? (
          <p className="mt-3 text-sm text-white/90">{attentionEmpty}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {attention.map((item) => (
              <li key={`${item.kind}:${item.id}`} className="flex flex-col gap-3 rounded-2xl border border-white/20 bg-white/10 p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex min-w-0 items-center gap-3">
                  {attentionIcon(item.kind)}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.title}</span>
                    <span className="text-xs text-white/85">
                      {item.kind === "approval" ? copy.awaitingBadge : item.kind === "deadline" ? `${copy.statusLabels.due}${item.sortKey ? ` · ${item.sortKey.slice(0, 10)}` : ""}` : copy.reviewBadge}
                    </span>
                  </span>
                </span>
                <Link href={item.kind === "approval" && hasApprovals ? "#approvals" : item.href} className={pillClassName("light", "shrink-0")}>
                  {copy.attentionActions[item.kind]}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {hiddenAttention > 0 ? <p className="mt-3 text-xs text-white/85">{copy.todayMore(hiddenAttention)}</p> : null}
      </section>

      {hasApprovals ? (
        <section id="approvals" aria-labelledby="ct-approvals" className={`mb-6 scroll-mt-24 ${CARD} p-4 sm:p-5`}>
          <div className="flex items-center gap-2">
            <ListChecks className="size-5 text-[color:var(--accent)]" aria-hidden="true" />
            <h2 id="ct-approvals" className="text-base font-semibold tracking-tight">{copy.approvalsHeading}</h2>
            <Badge tone="warning">{model.approvals.items.length}</Badge>
          </div>
          <ul className="mt-4 space-y-2">
            {model.approvals.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 rounded-2xl border border-white/60 bg-white/40 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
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

      <section aria-labelledby="ct-modules" className="mb-6">
        <h2 id="ct-modules" className="text-lg font-semibold tracking-tight text-[color:var(--text)]">{copy.modulesHeading}</h2>
        <p className={`mt-1 text-sm ${MUTED}`}>{copy.modulesIntro}</p>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((module) => (
            <ModuleCard key={module.id} module={module} model={model} copy={copy} l={l} />
          ))}

          <article className={`flex flex-col ${CARD} p-5`}>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-white/70 text-[color:var(--accent)]"><Bell className="size-5" aria-hidden="true" /></span>
              <h3 className="text-base font-semibold tracking-tight">{copy.notificationsHeading}</h3>
            </div>
            {unread.length > 0 ? (
              <div className="mt-4"><Badge tone="info">{`${unread.length} · ${copy.unreadBadge}`}</Badge></div>
            ) : null}
            {model.notifications.state === "unavailable" ? (
              <p role="status" className={`mt-3 text-sm ${MUTED}`}>{copy.stateUnavailable}</p>
            ) : notifications.length === 0 ? (
              <p className={`mt-3 text-sm ${MUTED}`}>{copy.emptyNotifications}</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {notifications.slice(0, 3).map(({ item, rendered }) => (
                  <li key={item.id}>
                    <Link href={rendered.href} className={`flex ${TAP} items-center justify-between gap-3 rounded-lg px-2 text-sm hover:bg-white/50`}>
                      <span className={`min-w-0 truncate ${item.readAt === null ? "font-medium" : "${MUTED}"}`}>{rendered.title}</span>
                      <ArrowRight className={`size-4 shrink-0 ${MUTED}`} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {unread[0] ? (
              <div className="mt-auto pt-4">
                <Link href={unread[0].rendered.href} className={pillClassName("accent", "w-full justify-between")}>
                  {copy.notificationsAction}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            ) : null}
          </article>
        </div>
      </section>

      <section aria-labelledby="ct-history" className={`mb-6 ${CARD} p-4 sm:p-5`}>
        <div className="flex items-center gap-2">
          <History className={`size-5 ${MUTED}`} aria-hidden="true" />
          <h2 id="ct-history" className="text-base font-semibold tracking-tight">{copy.historyHeading}</h2>
        </div>
        {model.history.state === "unavailable" ? (
          <p className={`mt-3 text-sm ${MUTED}`}>{copy.stateUnavailable}</p>
        ) : history.length === 0 ? (
          <p className={`mt-3 text-sm ${MUTED}`}>{copy.historyCompactEmpty}</p>
        ) : (
          <>
            <ol className="mt-4 space-y-2 border-l-2 border-[color:var(--accent)]/30 pl-4">
              {history.slice(0, 5).map((item) => (
                <li key={item.id} className="text-sm">
                  <p className="font-medium">{copy.historyActions[item.action] ?? copy.historyFallback}</p>
                  <p className={`text-xs ${MUTED}`}><time dateTime={item.createdAt}>{formatTimestamp(item.createdAt, locale)}</time></p>
                </li>
              ))}
            </ol>
            {history.length > 5 ? (
              <details className="group mt-3">
                <summary className={`flex ${TAP} cursor-pointer list-none items-center gap-1 text-sm font-semibold text-[color:var(--accent)]`}>
                  {copy.historyShowAll}
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <ol className="mt-2 space-y-2 border-l-2 border-[color:var(--accent)]/30 pl-4">
                  {history.slice(5).map((item) => (
                    <li key={item.id} className="text-sm">
                      <p className="font-medium">{copy.historyActions[item.action] ?? copy.historyFallback}</p>
                      <p className={`text-xs ${MUTED}`}><time dateTime={item.createdAt}>{formatTimestamp(item.createdAt, locale)}</time></p>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </>
        )}
      </section>

      <nav aria-labelledby="ct-tools" className="mb-6">
        <h2 id="ct-tools" className={`text-sm font-semibold tracking-tight ${MUTED}`}>{copy.moreToolsHeading}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {MORE_TOOLS.map((tool) => (
            <li key={tool.id}>
              <Link href={l(tool.href)} className={`inline-flex ${TAP} items-center rounded-full border border-[color:var(--glass-border)] bg-[var(--glass)] shadow-[var(--shadow)] backdrop-blur-[20px] px-4 text-sm font-semibold hover:bg-white/60`}>
                {copy.moreTools[tool.id]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <details className={`group ${CARD} p-4 sm:p-5`}>
        <summary className={`flex ${TAP} cursor-pointer list-none items-center gap-2`}>
          <TrendingUp className="size-4 text-[color:var(--accent)]" aria-hidden="true" />
          <span className="text-base font-semibold tracking-tight">{copy.riskIndicators}</span>
          <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className={`mt-2 text-xs ${MUTED}`}>{copy.benchmarkNote}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-white/60 bg-white/40 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.delayCost.title[locale]}</p>
            <p className="mt-1 text-lg font-semibold tracking-tight">{formatEurRange(GERMANY_BENCHMARKS.delayCost.minEur, GERMANY_BENCHMARKS.delayCost.maxEur)} <span className={`text-sm font-normal ${MUTED}`}>{GERMANY_BENCHMARKS.delayCost.unit[locale]}</span></p>
            <p className={`mt-2 text-xs leading-5 ${MUTED}`}>{GERMANY_BENCHMARKS.delayCost.note[locale]}</p>
            <p className={`mt-2 text-xs ${MUTED}`}>{copy.benchmarkSource}: {GERMANY_BENCHMARKS.delayCost.source.label} ({GERMANY_BENCHMARKS.delayCost.source.date})</p>
          </div>
          <div className="rounded-2xl border border-white/60 bg-white/40 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.energySpread.title[locale]}</p>
            <p className="mt-1 text-lg font-semibold tracking-tight">{formatEurRange(GERMANY_BENCHMARKS.energySpread.minEur, GERMANY_BENCHMARKS.energySpread.maxEur)} <span className={`text-sm font-normal ${MUTED}`}>{GERMANY_BENCHMARKS.energySpread.unit[locale]}</span></p>
            <p className={`mt-2 text-xs leading-5 ${MUTED}`}>{GERMANY_BENCHMARKS.energySpread.note[locale]}</p>
            <p className={`mt-2 text-xs ${MUTED}`}>{copy.benchmarkSource}: {GERMANY_BENCHMARKS.energySpread.source.label} ({GERMANY_BENCHMARKS.energySpread.source.date})</p>
          </div>
          <div className="rounded-2xl border border-white/60 bg-white/40 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.integrationSubsidy.title[locale]}</p>
            <p className={`mt-2 text-sm leading-6 ${MUTED}`}>{GERMANY_BENCHMARKS.integrationSubsidy.rule[locale]}</p>
            <p className={`mt-2 text-xs ${MUTED}`}>{copy.benchmarkSource}: {GERMANY_BENCHMARKS.integrationSubsidy.source.label} ({GERMANY_BENCHMARKS.integrationSubsidy.source.date})</p>
          </div>
          <div className="rounded-2xl border border-white/60 bg-white/40 p-4">
            <p className="text-sm font-medium">{GERMANY_BENCHMARKS.paperSignature.title[locale]}</p>
            <p className={`mt-2 text-sm leading-6 ${MUTED}`}>{GERMANY_BENCHMARKS.paperSignature.rule[locale]}</p>
            <p className={`mt-2 text-xs ${MUTED}`}>{copy.benchmarkSource}: {GERMANY_BENCHMARKS.paperSignature.source.label} ({GERMANY_BENCHMARKS.paperSignature.source.date})</p>
          </div>
        </div>
      </details>
    </div>
  )
}
