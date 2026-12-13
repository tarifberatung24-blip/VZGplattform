import type { Metadata } from "next"
import Link from "next/link"
import { Bell, Building2, CalendarClock, FileText, GraduationCap, Home, MessageCircle, ScrollText, type LucideIcon } from "lucide-react"
import { WorkerInstallButton } from "@/components/welcome-desk/worker-install-button"
import { WorkerJoin } from "@/components/welcome-desk/worker-join"
import { WorkerSharedDocuments } from "@/components/welcome-desk/worker-shared-documents"
import { WorkerTrainingView } from "@/components/welcome-desk/worker-training-view"
import { WorkerTrainings } from "@/components/welcome-desk/worker-trainings"
import { DeskStatusBadge } from "@/components/ui/desk"
import { cn } from "@/lib/utils"
import { renderChecklist } from "@/lib/welcome-desk/checklist"
import { openInvite } from "@/lib/welcome-desk/invite-upload"
import { workerCopy } from "@/lib/welcome-desk/pilot-copy"
import { isInviteToken } from "@/lib/welcome-desk/pilot"
import { isLocale } from "@/lib/i18n/dictionaries"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { fill } from "@/lib/welcome-desk/training-copy"
import { isUuid } from "@/lib/welcome-desk/training"
import { getWorkerTraining, listWorkerTrainings } from "@/lib/welcome-desk/training-server"
import { WORKER_TABS, buildWorkerFeed, parseWorkerTab, workerBadges, type FeedItem, type WorkerTab } from "@/lib/welcome-desk/worker-app"
import { workerAppCopy } from "@/lib/welcome-desk/worker-app-copy"
import { loadWorkerAppData } from "@/lib/welcome-desk/worker-app-server"
import { pendingReceipts } from "@/lib/welcome-desk/shared-documents"
import { listWorkerSharedDocuments } from "@/lib/welcome-desk/shared-documents-server"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ locale: string; token: string }>; searchParams?: Promise<{ tab?: string; training?: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, token } = await params
  const locale = isLocale(raw) ? raw : "bg"
  return {
    robots: { index: false, follow: false },
    // The token is in the URL: never send it to another site.
    referrer: "no-referrer",
    title: "HORIZON",
    ...(isInviteToken(token) ? { manifest: `/api/horizon/welcome-desk/worker-manifest?locale=${locale}&token=${encodeURIComponent(token)}` } : {}),
    appleWebApp: { capable: true, title: "HORIZON", statusBarStyle: "default" },
  }
}

const TAB_ICONS: Record<WorkerTab, LucideIcon> = {
  home: Home,
  documents: FileText,
  trainings: GraduationCap,
  chat: MessageCircle,
  conditions: ScrollText,
  notifications: Bell,
}

/**
 * The worker app: the worker's invite link, opened in the browser or installed
 * on the home screen (PWA). No account needed; the token is resolved on the
 * server on every request and pins every read to the worker's own case.
 */
export default async function WorkerInvitePage({ params, searchParams }: Params) {
  const { locale: raw, token } = await params
  const { tab: rawTab, training: rawTraining } = (await searchParams) ?? {}
  const locale = isLocale(raw) ? raw : "bg"
  const fallback = locale === "de" ? workerCopy.de : workerCopy.bg
  if (!createAdminClient()) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4">
        <p className="text-sm text-muted-foreground">{fallback.closed}</p>
      </main>
    )
  }
  const invite = await openInvite(token)
  if (!invite) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4">
        <p role="alert" className="text-sm text-destructive">{fallback.missing}</p>
      </main>
    )
  }

  const tab = parseWorkerTab(rawTab)
  const language = invite.language
  const app = workerAppCopy[language]
  // One training or company rule opens on its own tab (`?training=<assignment>`).
  const openTrainingId = (tab === "trainings" || tab === "conditions") && typeof rawTraining === "string" && isUuid(rawTraining) ? rawTraining : null
  const [trainings, data, openTraining, sharedDocuments] = await Promise.all([
    listWorkerTrainings(invite.caseId, invite.ownerId),
    loadWorkerAppData(invite.caseId, invite.ownerId),
    openTrainingId ? getWorkerTraining(invite.caseId, invite.ownerId, openTrainingId) : Promise.resolve(null),
    listWorkerSharedDocuments(invite.caseId, invite.ownerId),
  ])
  const courses = (trainings ?? []).filter((item) => !item.readConfirm)
  const rules = (trainings ?? []).filter((item) => item.readConfirm)
  // A link from one tab to an assignment of the other kind lands on the right view.
  const shownTraining = openTraining && (openTraining.readConfirm ? tab === "conditions" : tab === "trainings") ? openTraining : null
  const steps = renderChecklist(invite.checklist, language)
  const feed = buildWorkerFeed({
    trainings: (trainings ?? []).map((item) => ({ assignmentId: item.assignmentId, title: item.title, status: item.status, dueDate: item.dueDate, readConfirm: item.readConfirm })),
    deadlines: data.deadlines,
    messages: data.messages,
    steps: steps.map((step) => ({ key: step.key, status: step.status, referralOnly: step.referralOnly })),
    pendingReceipts: pendingReceipts(sharedDocuments),
  })
  const badges = workerBadges(feed)
  const base = `/${locale}/welcome-desk/join/${encodeURIComponent(token)}`
  const href = (target: WorkerTab) => (target === "home" ? base : `${base}?tab=${target}`)
  const dateFormat = new Intl.DateTimeFormat(language === "de" ? "de-DE" : language === "ro" ? "ro-RO" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })
  const formatDate = (value: string) => dateFormat.format(new Date(`${value}T00:00:00Z`))
  // Case title: "Welcome Desk · Name · Site". The third part is not a reliable
  // employer name (onboarding writes the site there), so only the name is used.
  const workerName = invite.title.split("·").map((part) => part.trim())[1] ?? ""

  function feedLabel(item: FeedItem): { title: string; hint: string | null } {
    if (item.kind === "rule_due") return { title: item.title, hint: item.dueDate ? fill(app.trainingDue, { date: formatDate(item.dueDate) }) : app.ruleDue }
    if (item.kind === "training_due") return { title: item.title, hint: item.dueDate ? fill(app.trainingDue, { date: formatDate(item.dueDate) }) : app.trainingNoDue }
    if (item.kind === "deadline") return { title: app.deadlineKinds[item.deadlineKind] ?? item.deadlineKind, hint: fill(app.deadlineTitle, { date: formatDate(item.dueDate) }) }
    if (item.kind === "message") return { title: app.messageNew, hint: null }
    if (item.kind === "receipts_pending") return { title: fill(app.receiptsPending, { n: item.count }), hint: null }
    return { title: fill(app.documentsMissing, { n: item.count }), hint: null }
  }

  const feedList = (items: FeedItem[]) => (
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
      {items.map((item) => {
        const label = feedLabel(item)
        const overdue = (item.kind === "training_due" || item.kind === "rule_due" || item.kind === "deadline") && item.overdue
        const target = item.kind === "training_due" || item.kind === "rule_due" ? `${base}?tab=${item.tab}&training=${item.id}` : href(item.tab)
        return (
          <li key={`${item.kind}:${item.id}`}>
            <Link href={target} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-900">{label.title}</span>
                {label.hint ? <span className="block text-xs text-slate-500">{label.hint}</span> : null}
              </span>
              {overdue ? <DeskStatusBadge tone="danger">{app.overdue}</DeskStatusBadge> : <span className="text-xs font-medium text-slate-600">{app.open}</span>}
            </Link>
          </li>
        )
      })}
    </ul>
  )

  return (
    <div lang={language} className="min-h-screen bg-[#F8FAFC]">
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-6">
        <header className="mb-5">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">HORIZON</p>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{tab === "home" ? `${app.hello}${workerName ? `, ${workerName}` : ""}` : app.tabs[tab]}</h1>
          {invite.institution ? <p className="mt-0.5 text-sm text-slate-500">{invite.institution}</p> : null}
        </header>

        {tab === "home" ? (
          <div className="space-y-4">
            {feed.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-semibold text-emerald-900">{app.allDone}</p>
                <p className="text-sm text-emerald-800">{app.allDoneHint}</p>
              </div>
            ) : (
              <section aria-labelledby="tasks" className="space-y-2">
                <h2 id="tasks" className="text-sm font-semibold text-slate-900">{app.tasksTitle}</h2>
                {feedList(feed.slice(0, 5))}
              </section>
            )}
            <WorkerInstallButton label={app.install} iosHint={app.installIos} />
          </div>
        ) : tab === "documents" ? (
          <div className="space-y-5">
            <WorkerSharedDocuments token={token} language={language} items={sharedDocuments} />
            <WorkerJoin token={token} language={language} items={invite.checklist} art9OnFile={invite.art9OnFile} view="documents" />
          </div>
        ) : shownTraining ? (
          <WorkerTrainingView training={shownTraining} token={token} fallbackLanguage={language} backHref={href(tab)} />
        ) : tab === "trainings" ? (
          <div className="space-y-3">
            {openTrainingId ? <p role="alert" className="text-sm text-destructive">{fallback.missing}</p> : null}
            <WorkerTrainings locale={locale} token={token} language={language} items={courses} />
          </div>
        ) : tab === "chat" ? (
          <WorkerJoin token={token} language={language} items={invite.checklist} art9OnFile={invite.art9OnFile} view="chat" />
        ) : tab === "conditions" ? (
          <div className="space-y-4">
            {openTrainingId ? <p role="alert" className="text-sm text-destructive">{fallback.missing}</p> : null}
            <section className="rounded-xl border border-slate-200 bg-white">
              <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900"><ScrollText className="size-4 text-slate-500" aria-hidden="true" />{app.rulesTitle}</h2>
              {rules.length === 0 ? <p className="px-4 py-4 text-sm text-slate-500">{app.rulesEmpty}</p> : (
                <ul className="divide-y divide-slate-100">
                  {rules.map((rule) => (
                    <li key={rule.assignmentId}>
                      <Link href={`${base}?tab=conditions&training=${rule.assignmentId}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-sm hover:bg-slate-50">
                        <span className="min-w-0 truncate text-slate-900">{rule.title}</span>
                        {rule.status === "passed"
                          ? <DeskStatusBadge tone="success">{app.confirmed}</DeskStatusBadge>
                          : <span className="shrink-0 text-xs font-medium text-slate-600">{app.ruleDue}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900"><Building2 className="size-4 text-slate-500" aria-hidden="true" />{app.conditionsTitle}</h2>
              <dl className="space-y-2 text-sm">
                {invite.institution ? <div><dt className="text-xs text-slate-500">{app.site}</dt><dd className="text-slate-900">{invite.institution}</dd></div> : null}
              </dl>
            </section>
            <section className="rounded-xl border border-slate-200 bg-white">
              <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900"><CalendarClock className="size-4 text-slate-500" aria-hidden="true" />{app.deadlinesTitle}</h2>
              {data.deadlines.filter((deadline) => deadline.status === "open").length === 0 ? <p className="px-4 py-4 text-sm text-slate-500">{app.noDeadlines}</p> : (
                <ul className="divide-y divide-slate-100">
                  {data.deadlines.filter((deadline) => deadline.status === "open").map((deadline) => (
                    <li key={`${deadline.kind}:${deadline.dueDate}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-sm">
                      <span className="text-slate-900">{app.deadlineKinds[deadline.kind] ?? deadline.kind}</span>
                      <span className="tabular-nums text-slate-600">{formatDate(deadline.dueDate)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : (
          feed.length === 0 ? <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">{app.notificationsEmpty}</p> : feedList(feed)
        )}
      </main>

      <nav aria-label="HORIZON" className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-[20px]">
        <ul className="mx-auto grid max-w-md grid-cols-6">
          {WORKER_TABS.map((key) => {
            const Icon = TAB_ICONS[key]
            const count = key === "home" ? 0 : badges[key] ?? 0
            const active = key === tab
            return (
              <li key={key}>
                <Link
                  href={href(key)}
                  aria-current={active ? "page" : undefined}
                  className={cn("relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-medium focus-visible:outline-2", active ? "text-slate-900" : "text-slate-500")}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="w-full truncate text-center">{app.tabs[key]}</span>
                  {count > 0 ? (
                    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
                      {count}
                      <span className="sr-only"> {app.tabs.notifications}</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
