import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Briefcase,
  CalendarClock,
  ChartLine,
  ChevronDown,
  Clock3,
  FileCheck2,
  FileText,
  FolderOpen,
  History,
  ListChecks,
  Mail,
  Network,
  TrendingUp,
  UserRound,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react"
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
import { GlassStage, type GlassNavItem } from "@/components/control-tower/glass-stage"
import { AgentChatPanel } from "@/components/agent-core/agent-chat-panel"
import { agentChatCopy } from "@/lib/agent-core/copy"
import styles from "./control-tower.module.css"

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info"

const BADGE_CLASS: Record<BadgeTone, string> = {
  neutral: styles.badge,
  info: styles.badge,
  success: `${styles.badge} ${styles.badgeSuccess}`,
  warning: `${styles.badge} ${styles.badgeUrgent}`,
  danger: `${styles.badge} ${styles.badgeDanger}`,
}

function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: BadgeTone }) {
  return <span className={BADGE_CLASS[tone]}>{children}</span>
}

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
const GRID_COLUMNS = ["1", "2", "3", "4", "5", "6"]
const GRID_ROWS = ["A", "B", "C", "D", "E", "F"]

function statusLabel(status: string, copy: ControlTowerCopy): string {
  return copy.statusLabels[status] ?? status
}

function formatTimestamp(value: string, locale: "bg" | "de"): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }).format(date)
}

/** Logo: three nested arches, white on the glass. */
function GlassLogo() {
  return (
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" focusable="false" className="shrink-0">
      <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round">
        <path d="M5 44V24a19 19 0 0 1 38 0v20" />
        <path d="M13 44V24a11 11 0 0 1 22 0v20" />
        <path d="M21 44V24a3 3 0 0 1 6 0v20" />
      </g>
    </svg>
  )
}

type Tone = "purple" | "green" | "orange" | "blue"

/** Faint colour glow per module card (decorative). */
const MODULE_TONES: Record<ModuleId, Tone> = {
  letters: "blue",
  deadlines: "orange",
  documents: "purple",
  cases: "green",
  contracts: "purple",
  business: "orange",
  welcomeDesk: "green",
  account: "blue",
}

const MAIN_NAV: readonly ModuleId[] = ["letters", "deadlines", "documents", "cases", "contracts"]

function IconBox({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className={styles.iconBox} aria-hidden="true">
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  )
}

function ModuleCard({ module, model, copy, l }: { module: TowerModule; model: ControlTowerViewModel; copy: ControlTowerCopy; l: (path: string) => string }) {
  const text = copy.modules[module.id]
  const icon = MODULE_ICONS[module.id]
  const empty = module.state === "empty" && module.id !== "account"
  const welcomeDeskPreviews = module.id === "welcomeDesk" ? model.nextActions.items.slice(0, 3) : []

  if (module.needsSetup) {
    return (
      <article className={`${styles.card} flex flex-col p-5`} data-tone={MODULE_TONES[module.id]} style={{ borderStyle: "dashed" }}>
        <div className="flex items-center gap-3">
          <IconBox icon={icon} />
          <h3 className="text-base font-bold tracking-tight">{text.title}</h3>
        </div>
        <p className={`mt-3 text-sm leading-6 ${styles.muted}`}>{copy.businessSetupText}</p>
        <Link href={l(module.href)} className={`${styles.link} mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-sm`}>
          {copy.businessSetupAction}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </article>
    )
  }

  return (
    <article className={`${styles.card} flex flex-col p-5`} data-tone={MODULE_TONES[module.id]}>
      <div className="flex items-center gap-3">
        <IconBox icon={icon} />
        <div className="min-w-0">
          <h3 className="text-base font-bold tracking-tight">{text.title}</h3>
          <p className={`text-sm leading-5 ${styles.muted}`}>{text.description}</p>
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
              {item.status ? <span className={`shrink-0 text-xs ${styles.muted}`}>{statusLabel(item.status, copy)}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}

      {welcomeDeskPreviews.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {welcomeDeskPreviews.map((item) => (
            <li key={item.id}>
              <Link href={l(item.href)} className={`${styles.linkRow} flex min-h-11 items-center justify-between gap-3 px-2 text-sm`}>
                <span className="min-w-0 truncate">{copy.nextActionLabels[item.copyKey]}</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {module.state === "unavailable" ? (
        <p role="status" className={`mt-3 text-sm ${styles.muted}`}>{copy.stateUnavailable}</p>
      ) : empty ? (
        <p className={`mt-3 text-sm ${styles.muted}`}>{text.emptyText}</p>
      ) : null}

      <div className="mt-auto pt-4">
        <Link href={l(module.href)} className={`${empty ? styles.btnGhost : styles.btn} w-full justify-between`}>
          {empty ? text.emptyAction : text.action}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}

function PillarTile({ href, label, icons }: { href: string; label: string; icons: LucideIcon[] }) {
  return (
    <a href={href} className={styles.tile}>
      <span className="flex items-center gap-2">
        {icons.map((Icon, index) => <IconBox key={index} icon={Icon} />)}
      </span>
      <span>{label}</span>
    </a>
  )
}

function attentionIcon(kind: AttentionItem["kind"]) {
  const Icon = kind === "approval" ? ListChecks : kind === "deadline" ? Clock3 : FileText
  return <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
}

/** `agentEnabled`: FEATURE_AGENT_CORE=1 on the server; adds the AI Agent Core chat section. */
export function ControlTower({ model, agentEnabled = false }: { model: ControlTowerViewModel; agentEnabled?: boolean }) {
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
  const reviewHref = hasApprovals ? "#approvals" : "#ct-today"
  const aiHref = hasApprovals ? "#approvals" : "#ct-modules"

  const attentionEmpty =
    model.deadlines.state === "unavailable" || model.documents.state === "unavailable" || model.approvals.state === "unavailable"
      ? copy.attentionUnavailable
      : copy.todayEmpty

  const navItems: GlassNavItem[] = modules.map((module) => ({ id: module.id, href: l(module.href), label: copy.modules[module.id].title, icon: module.id }))
  const isMain = (id: string) => (MAIN_NAV as readonly string[]).includes(id)
  const mainNav = navItems.filter((item) => isMain(item.id))
  const moreNav: GlassNavItem[] = [
    ...navItems.filter((item) => !isMain(item.id)),
    { id: "dashboard", href: l("/dashboard"), label: copy.moreTools.dashboard, icon: "dashboard" },
  ]

  const header = (
    <div className="flex items-center gap-3 sm:gap-4">
      <GlassLogo />
      <div className="min-w-0">
        <h1 className={`${styles.title} text-lg font-extrabold uppercase leading-tight tracking-[0.04em] sm:text-2xl`}>HORIZON CONTROL TOWER</h1>
        <p className={`text-xs font-medium leading-5 sm:text-sm ${styles.muted}`}>{copy.subtitle}</p>
      </div>
    </div>
  )

  const overview = (
    <>
      <p className={`max-w-2xl text-sm leading-6 ${styles.muted}`}>
        <strong className={styles.text}>{copy.greeting(model.firstName)}</strong> {copy.intro}
      </p>

      <nav aria-label={copy.mapLabel} className={`${styles.pillars} mb-5 mt-4`}>
        <PillarTile href="#ct-modules" label={copy.pillars.cases} icons={[FolderOpen, FileText]} />
        <PillarTile href="#ct-today" label={copy.pillars.deadlines} icons={[CalendarClock, Bell]} />
        <PillarTile href={aiHref} label={copy.pillars.ai} icons={[Network]} />
        <PillarTile href={reviewHref} label={copy.pillars.review} icons={[FileCheck2]} />
        <PillarTile href="#ct-history" label={copy.pillars.history} icons={[ChartLine]} />
      </nav>

      <section aria-labelledby="ct-today" className={`${styles.urgent} mb-6 mt-4 p-4 sm:p-5`}>
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-5 shrink-0 text-orange-300" aria-hidden="true" />
          <h2 id="ct-today" className="scroll-mt-4 text-lg font-bold tracking-tight">{copy.todayHeading}</h2>
          {model.attention.length > 0 ? <Badge tone="warning">{model.attention.length}</Badge> : null}
        </div>
        {attention.length === 0 ? (
          <p className={`mt-3 text-sm ${styles.muted}`}>{attentionEmpty}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {attention.map((item) => (
              <li key={`${item.kind}:${item.id}`} className={`${styles.row} flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between`}>
                <span className="flex min-w-0 items-center gap-3">
                  {attentionIcon(item.kind)}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{item.title}</span>
                    <span className={`text-xs ${styles.muted}`}>
                      {item.kind === "approval" ? copy.awaitingBadge : item.kind === "deadline" ? `${copy.statusLabels.due}${item.sortKey ? ` · ${item.sortKey.slice(0, 10)}` : ""}` : copy.reviewBadge}
                    </span>
                  </span>
                </span>
                <Link href={item.kind === "approval" && hasApprovals ? "#approvals" : item.href} className={`${styles.btn} shrink-0`}>
                  {copy.attentionActions[item.kind]}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {hiddenAttention > 0 ? <p className={`mt-3 text-xs ${styles.muted}`}>{copy.todayMore(hiddenAttention)}</p> : null}
      </section>

      {hasApprovals ? (
        <section id="approvals" aria-labelledby="ct-approvals" className={`${styles.card} mb-6 scroll-mt-4 p-4 sm:p-5`}>
          <div className="flex items-center gap-2">
            <ListChecks className="size-5" strokeWidth={1.75} aria-hidden="true" />
            <h2 id="ct-approvals" className="text-base font-bold tracking-tight">{copy.approvalsHeading}</h2>
            <Badge tone="warning">{model.approvals.items.length}</Badge>
          </div>
          <ul className="mt-4 space-y-2">
            {model.approvals.items.map((item) => (
              <li key={item.id} className={`${styles.row} flex flex-col gap-3 p-3 text-sm sm:flex-row sm:items-center sm:justify-between`}>
                <span className="min-w-0 truncate font-semibold">{item.summary}</span>
                <RunDecisionButtons
                  runId={item.runId}
                  labels={{ approve: copy.approvalApprove, reject: copy.approvalReject, working: copy.approvalWorking, failed: copy.approvalFailed }}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

    </>
  )

  const modulesSection = (
    <>
      <section aria-labelledby="ct-modules" className="mb-6">
        <h2 id="ct-modules" className="scroll-mt-4 text-lg font-bold tracking-tight">{copy.modulesHeading}</h2>
        <p className={`mt-1 text-sm ${styles.muted}`}>{copy.modulesIntro}</p>
        <div className={`${styles.moduleGrid} mt-4`}>
          {modules.map((module) => (
            <ModuleCard key={module.id} module={module} model={model} copy={copy} l={l} />
          ))}

          <article className={`${styles.card} flex flex-col p-5`} data-tone="blue">
            <div className="flex items-center gap-3">
              <IconBox icon={Bell} />
              <h3 className="text-base font-bold tracking-tight">{copy.notificationsHeading}</h3>
            </div>
            {unread.length > 0 ? (
              <div className="mt-4"><Badge tone="info">{`${unread.length} · ${copy.unreadBadge}`}</Badge></div>
            ) : null}
            {model.notifications.state === "unavailable" ? (
              <p role="status" className={`mt-3 text-sm ${styles.muted}`}>{copy.stateUnavailable}</p>
            ) : notifications.length === 0 ? (
              <p className={`mt-3 text-sm ${styles.muted}`}>{copy.emptyNotifications}</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {notifications.slice(0, 3).map(({ item, rendered }) => (
                  <li key={item.id}>
                    <Link href={rendered.href} className={`${styles.linkRow} flex min-h-11 items-center justify-between gap-3 px-2 text-sm`}>
                      <span className={`min-w-0 truncate ${item.readAt === null ? "font-semibold" : styles.muted}`}>{rendered.title}</span>
                      <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {unread[0] ? (
              <div className="mt-auto pt-4">
                <Link href={unread[0].rendered.href} className={`${styles.btn} w-full justify-between`}>
                  {copy.notificationsAction}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            ) : null}
          </article>
        </div>
      </section>

    </>
  )

  const historySection = (
    <>
      <section aria-labelledby="ct-history" className={`${styles.card} mb-6 p-4 sm:p-5`}>
        <div className="flex items-center gap-2">
          <History className="size-5" strokeWidth={1.75} aria-hidden="true" />
          <h2 id="ct-history" className="scroll-mt-4 text-base font-bold tracking-tight">{copy.historyHeading}</h2>
        </div>
        {model.history.state === "unavailable" ? (
          <p className={`mt-3 text-sm ${styles.muted}`}>{copy.stateUnavailable}</p>
        ) : history.length === 0 ? (
          <p className={`mt-3 text-sm ${styles.muted}`}>{copy.historyCompactEmpty}</p>
        ) : (
          <>
            <ol className={`${styles.history} mt-4 space-y-2 pl-4`}>
              {history.slice(0, 5).map((item) => (
                <li key={item.id} className="text-sm">
                  <p className="font-semibold">{copy.historyActions[item.action] ?? copy.historyFallback}</p>
                  <p className={`text-xs ${styles.muted}`}><time dateTime={item.createdAt}>{formatTimestamp(item.createdAt, locale)}</time></p>
                </li>
              ))}
            </ol>
            {history.length > 5 ? (
              <details className="group mt-3">
                <summary className={`${styles.link} flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm`}>
                  {copy.historyShowAll}
                  <ChevronDown className="size-4 transition-none group-open:rotate-180" aria-hidden="true" />
                </summary>
                <ol className={`${styles.history} mt-2 space-y-2 pl-4`}>
                  {history.slice(5).map((item) => (
                    <li key={item.id} className="text-sm">
                      <p className="font-semibold">{copy.historyActions[item.action] ?? copy.historyFallback}</p>
                      <p className={`text-xs ${styles.muted}`}><time dateTime={item.createdAt}>{formatTimestamp(item.createdAt, locale)}</time></p>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </>
        )}
      </section>

    </>
  )

  const toolsSection = (
    <>
      <nav aria-labelledby="ct-tools" className="mb-6">
        <h2 id="ct-tools" className={`text-sm font-bold tracking-tight ${styles.muted}`}>{copy.moreToolsHeading}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {MORE_TOOLS.map((tool) => (
            <li key={tool.id}>
              <Link href={l(tool.href)} className={styles.chip}>{copy.moreTools[tool.id]}</Link>
            </li>
          ))}
        </ul>
      </nav>

      <details className={`group ${styles.card} p-4 sm:p-5`}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2">
          <TrendingUp className="size-4" aria-hidden="true" />
          <span className="text-base font-bold tracking-tight">{copy.riskIndicators}</span>
          <ChevronDown className="ml-auto size-4 transition-none group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className={`mt-2 text-xs ${styles.muted}`}>{copy.benchmarkNote}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {([GERMANY_BENCHMARKS.delayCost, GERMANY_BENCHMARKS.energySpread] as const).map((item) => (
            <div key={item.title.de} className={`${styles.row} p-4`}>
              <p className="text-sm font-semibold">{item.title[locale]}</p>
              <p className="mt-1 text-lg font-bold tracking-tight">{formatEurRange(item.minEur, item.maxEur)} <span className={`text-sm font-normal ${styles.muted}`}>{item.unit[locale]}</span></p>
              <p className={`mt-2 text-xs leading-5 ${styles.muted}`}>{item.note[locale]}</p>
              <p className={`mt-2 text-xs ${styles.muted}`}>{copy.benchmarkSource}: {item.source.label} ({item.source.date})</p>
            </div>
          ))}
          {([GERMANY_BENCHMARKS.integrationSubsidy, GERMANY_BENCHMARKS.paperSignature] as const).map((item) => (
            <div key={item.title.de} className={`${styles.row} p-4`}>
              <p className="text-sm font-semibold">{item.title[locale]}</p>
              <p className={`mt-2 text-sm leading-6 ${styles.muted}`}>{item.rule[locale]}</p>
              <p className={`mt-2 text-xs ${styles.muted}`}>{copy.benchmarkSource}: {item.source.label} ({item.source.date})</p>
            </div>
          ))}
        </div>
      </details>
    </>
  )

  return (
    <GlassStage
      labels={{ open: copy.glass.open, close: copy.glass.close, navLabel: copy.glass.navLabel, more: copy.glass.more, panel: copy.glass.panel }}
      nav={mainNav}
      more={moreNav}
      header={header}
      sections={[
        { id: "overview", icon: "overview", label: copy.glass.sections.overview, content: overview },
        { id: "modules", icon: "modules", label: copy.glass.sections.modules, content: modulesSection },
        { id: "history", icon: "history", label: copy.glass.sections.history, content: historySection },
        { id: "tools", icon: "tools", label: copy.glass.sections.tools, content: toolsSection },
        ...(agentEnabled
          ? [{ id: "assistant" as const, icon: "assistant" as const, label: agentChatCopy[locale].sectionLabel, content: <AgentChatPanel locale={locale} /> }]
          : []),
      ]}
    />
  )
}
