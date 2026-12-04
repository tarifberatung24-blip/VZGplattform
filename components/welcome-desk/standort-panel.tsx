"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { BriefcaseBusiness, Check, Download, ExternalLink, Link2, MessageCircle, Plus, RefreshCw, Send, Users, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { checklistSteps, type ChecklistStatus } from "@/lib/welcome-desk/checklist"
import { siteCopy, statusLabel } from "@/lib/welcome-desk/pilot-copy"
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client"

type ChecklistItem = { key: string; status: ChecklistStatus }
type CandidateStage = "new" | "screening" | "offer" | "hired" | "onboarding"
type Candidate = {
  id: string
  name: string
  role: string
  site: string
  language: "bg" | "ro" | "de"
  contact: string
  stage: CandidateStage
}
type LiveWorker = {
  caseId: string
  name: string
  site: string
  language: "bg" | "ro" | "de"
  statusTag: "on_site" | "issue" | "done" | null
  latestMessageAt: string | null
  latestSenderRole: "manager" | "worker" | null
  latestOriginalText: string | null
  latestTranslatedTextDe: string | null
}
type LiveMessage = {
  id: string
  case_id: string
  sender_role: "manager" | "worker"
  status_tag: "on_site" | "issue" | "done" | null
  original_text: string
  original_lang: "bg" | "ro" | "de"
  translated_text_de: string
  translated_text_worker: string
  created_at: string
}
type CandidateIntake = Pick<Candidate, "name" | "role" | "site" | "language" | "contact">
type CaseDocument = {
  id: string
  name: string
  mime: string
  createdAt: string
  viewUrl: string
  downloadUrl: string
}
type SiteCase = {
  id: string
  title: string
  institution: string | null
  organizationId: string | null
  language: string
  checklist: ChecklistItem[]
}
type Org = { organizationId: string; role: string }

const STATUS_CYCLE: readonly ChecklistStatus[] = ["todo", "in_progress", "done", "blocked", "not_applicable"]
const PIPELINE_STAGES: readonly Exclude<CandidateStage, "onboarding">[] = ["new", "screening", "offer", "hired"]

const PILL_STYLES: Record<ChecklistStatus, string> = {
  done: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  in_progress: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  todo: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  blocked: "bg-red-500/15 text-red-700 dark:text-red-400",
  not_applicable: "bg-muted text-muted-foreground",
}

function workerLanguageOf(value: string): "bg" | "de" | "ro" {
  return value === "de" || value === "ro" ? value : "bg"
}

function displayName(title: string): string {
  const parts = title.split(" · ")
  return parts.length >= 2 ? (parts[1] ?? title) : title
}

/**
 * Horizon Manager: the employer workspace for one site's onboarding.
 * One row is one employee; the six pills are the six administrative steps.
 * A click on a pill moves that step one status forward; the link button copies
 * the worker's invite URL (issuing it first when the manager has not copied it
 * in this session, because the database keeps only the token's hash).
 */
export function StandortPanel({ locale }: { locale: string }) {
  const copy = locale === "de" ? siteCopy.de : siteCopy.bg
  const labels = locale === "de" ? statusLabel.de : statusLabel.bg
  const [cases, setCases] = useState<SiteCase[]>([])
  const [orgs, setOrgs] = useState<Org[]>([])
  const [view, setView] = useState<"team" | "hiring" | "live">("team")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [name, setName] = useState("")
  const [employer, setEmployer] = useState("")
  const [language, setLanguage] = useState<"bg" | "de" | "ro">("bg")
  const [organizationId, setOrganizationId] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [invitePaths, setInvitePaths] = useState<Record<string, string>>({})
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null)
  const [documents, setDocuments] = useState<CaseDocument[]>([])
  const [documentsLoading, setDocumentsLoading] = useState(false)
  const [documentsFailed, setDocumentsFailed] = useState(false)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [candidatesLoading, setCandidatesLoading] = useState(false)
  const [candidateDialogOpen, setCandidateDialogOpen] = useState(false)
  const [candidateForm, setCandidateForm] = useState<CandidateIntake>({
    name: "",
    role: "",
    site: "",
    language: "bg",
    contact: "",
  })
  const [candidatePending, setCandidatePending] = useState(false)
  const [pendingCandidateId, setPendingCandidateId] = useState<string | null>(null)
  const [onboardingCases, setOnboardingCases] = useState<Record<string, { caseId: string; invitePath: string }>>({})
  const [liveWorkers, setLiveWorkers] = useState<LiveWorker[]>([])
  const [liveCaseId, setLiveCaseId] = useState<string | null>(null)
  const [liveMessages, setLiveMessages] = useState<LiveMessage[]>([])
  const [liveSiteFilter, setLiveSiteFilter] = useState("")
  const [liveReply, setLiveReply] = useState("")
  const [liveReplyPending, setLiveReplyPending] = useState(false)
  const [liveOriginalVisible, setLiveOriginalVisible] = useState<Record<string, boolean>>({})

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/horizon/welcome-desk/checklist", { cache: "no-store" })
      if (!response.ok) {
        setError(copy.failed)
        return
      }
      const body = await response.json() as { cases?: SiteCase[]; organizations?: Org[] | null }
      setCases(body.cases ?? [])
      const nextOrgs = body.organizations ?? []
      setOrgs(nextOrgs)
      if (nextOrgs.length === 1) setOrganizationId(nextOrgs[0].organizationId)
    } catch {
      setError(copy.failed)
    }
  }, [copy.failed])

  useEffect(() => {
    void load()
    let active = true
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null = null
    let fallbackTimer: number | null = null
    const client = createSupabaseBrowserClient()

    async function subscribe() {
      const { data: { user }, error: authError } = await client.auth.getUser()
      if (!active || authError || !user) return

      fallbackTimer = window.setInterval(() => void load(), 15_000)
      channel = client
        .channel(`welcome-desk-checklist-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "welcome_desk_checklist_items",
            filter: `owner_id=eq.${user.id}`,
          },
          () => void load(),
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED" && fallbackTimer !== null) {
            window.clearInterval(fallbackTimer)
            fallbackTimer = null
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            if (fallbackTimer === null) fallbackTimer = window.setInterval(() => void load(), 15_000)
          }
        })
    }

    void subscribe()
    return () => {
      active = false
      if (fallbackTimer !== null) window.clearInterval(fallbackTimer)
      if (channel) void client.removeChannel(channel)
    }
  }, [load])

  useEffect(() => {
    if (view !== "hiring") return
    let active = true
    setCandidatesLoading(true)
    void fetch("/api/horizon/welcome-desk/hiring", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Hiring endpoint failed")
        return await response.json() as { candidates?: Candidate[] }
      })
      .then((body) => {
        if (active) setCandidates(body.candidates ?? [])
      })
      .catch(() => {
        if (active) setError(copy.failed)
      })
      .finally(() => {
        if (active) setCandidatesLoading(false)
      })
    return () => { active = false }
  }, [copy.failed, view])

  const loadLiveWorkers = useCallback(async () => {
    try {
      const response = await fetch("/api/horizon/welcome-desk/messages", { cache: "no-store" })
      if (!response.ok) {
        setError(copy.failed)
        return
      }
      const body = await response.json() as { workers?: LiveWorker[] }
      const nextWorkers = body.workers ?? []
      setLiveWorkers(nextWorkers)
      setLiveCaseId((current) =>
        current && nextWorkers.some((worker) => worker.caseId === current)
          ? current
          : nextWorkers[0]?.caseId ?? null,
      )
    } catch {
      setError(copy.failed)
    }
  }, [copy.failed])

  const loadLiveMessages = useCallback(async (caseId: string) => {
    try {
      const response = await fetch(`/api/horizon/welcome-desk/messages?caseId=${encodeURIComponent(caseId)}`, { cache: "no-store" })
      if (!response.ok) {
        setError(copy.failed)
        return
      }
      const body = await response.json() as { messages?: LiveMessage[] }
      setLiveMessages(body.messages ?? [])
    } catch {
      setError(copy.failed)
    }
  }, [copy.failed])

  useEffect(() => {
    if (view !== "live") return
    void loadLiveWorkers()
    let active = true
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null = null
    const pollTimer = window.setInterval(() => {
      void loadLiveWorkers()
      if (liveCaseId) void loadLiveMessages(liveCaseId)
    }, 10_000)
    const client = createSupabaseBrowserClient()

    async function subscribe() {
      const { data: { user }, error: authError } = await client.auth.getUser()
      if (!active || authError || !user) return
      channel = client
        .channel(`welcome-desk-site-messages-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "welcome_desk_site_messages",
            filter: `owner_id=eq.${user.id}`,
          },
          (payload) => {
            void loadLiveWorkers()
            const caseId = (payload.new as { case_id?: string }).case_id
            if (caseId) void loadLiveMessages(caseId)
          },
        )
        .subscribe()
    }
    void subscribe()
    return () => {
      active = false
      window.clearInterval(pollTimer)
      if (channel) void client.removeChannel(channel)
    }
  }, [liveCaseId, loadLiveMessages, loadLiveWorkers, view])

  useEffect(() => {
    if (view === "live" && liveCaseId) void loadLiveMessages(liveCaseId)
  }, [liveCaseId, loadLiveMessages, view])

  useEffect(() => {
    if (!selectedCaseId) {
      setDocuments([])
      setDocumentsFailed(false)
      return
    }
    let active = true
    setDocumentsLoading(true)
    setDocumentsFailed(false)
    void fetch(`/api/horizon/welcome-desk/checklist/${selectedCaseId}/documents`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Document links unavailable")
        return await response.json() as { documents?: CaseDocument[] }
      })
      .then((body) => {
        if (active) setDocuments(body.documents ?? [])
      })
      .catch(() => {
        if (active) setDocumentsFailed(true)
      })
      .finally(() => {
        if (active) setDocumentsLoading(false)
      })
    return () => { active = false }
  }, [selectedCaseId])

  async function createCase() {
    setPending(true)
    setError(null)
    const response = await fetch("/api/horizon/welcome-desk/checklist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        employerName: employer,
        language,
        ...(organizationId ? { organizationId } : {}),
      }),
    })
    setPending(false)
    if (response.status === 403) {
      setError(copy.forbidden)
      return
    }
    if (!response.ok) {
      setError(copy.failed)
      return
    }
    const body = await response.json() as { caseId?: string; invitePath?: string | null }
    if (body.caseId && body.invitePath) {
      setInvitePaths((current) => ({ ...current, [body.caseId as string]: body.invitePath as string }))
      setCopiedId(body.caseId)
    }
    setName("")
    setEmployer("")
    setDialogOpen(false)
    await load()
  }

  async function cycleStatus(caseId: string, stepKey: string, status: ChecklistStatus) {
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(status) + 1) % STATUS_CYCLE.length]
    await setStatus(caseId, stepKey, next)
  }

  async function setStatus(caseId: string, stepKey: string, status: ChecklistStatus) {
    const response = await fetch("/api/horizon/welcome-desk/checklist", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId, stepKey, status }),
    })
    if (response.status === 409) {
      setError(copy.art9Blocked)
      return
    }
    if (!response.ok) {
      setError(copy.failed)
      return
    }
    setError(null)
    await load()
  }

  async function copyInvite(caseId: string, forceNew: boolean) {
    setError(null)
    let path = forceNew ? undefined : invitePaths[caseId]
    if (!path) {
      const response = await fetch("/api/horizon/welcome-desk/invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId }),
      })
      if (!response.ok) {
        setError(copy.failed)
        return
      }
      const body = await response.json() as { invitePath?: string }
      path = body.invitePath
      if (!path) {
        setError(copy.failed)
        return
      }
      setInvitePaths((current) => ({ ...current, [caseId]: path as string }))
    }
    const item = cases.find((entry) => entry.id === caseId)
    const target = `${window.location.origin}/${workerLanguageOf(item?.language ?? "bg")}${path}`
    try {
      await navigator.clipboard.writeText(target)
    } catch {
      setError(copy.failed)
      return
    }
    setCopiedId(caseId)
    window.setTimeout(() => {
      setCopiedId((current) => (current === caseId ? null : current))
    }, 2000)
  }

  async function createCandidate() {
    setCandidatePending(true)
    setError(null)
    try {
      const response = await fetch("/api/horizon/welcome-desk/hiring", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(candidateForm),
      })
      if (!response.ok) {
        setError(copy.hiringFailed)
        return
      }
      const body = await response.json() as { candidate?: Candidate }
      const createdCandidate = body.candidate
      if (!createdCandidate) {
        setError(copy.hiringFailed)
        return
      }
      setCandidates((current) => [createdCandidate, ...current])
      setCandidateForm({ name: "", role: "", site: "", language: "bg", contact: "" })
      setCandidateDialogOpen(false)
    } catch {
      setError(copy.hiringFailed)
    } finally {
      setCandidatePending(false)
    }
  }

  async function changeCandidateStage(candidateId: string, stage: CandidateStage) {
    try {
      const response = await fetch("/api/horizon/welcome-desk/hiring", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId, stage }),
      })
      if (!response.ok) {
        setError(copy.hiringFailed)
        return
      }
      setCandidates((current) => current.map((candidate) =>
        candidate.id === candidateId ? { ...candidate, stage } : candidate,
      ))
    } catch {
      setError(copy.hiringFailed)
    }
  }

  async function moveCandidateToOnboarding(candidate: Candidate) {
    setPendingCandidateId(candidate.id)
    setError(null)
    try {
      let onboarding = onboardingCases[candidate.id]
      if (!onboarding) {
        const createResponse = await fetch("/api/horizon/welcome-desk/checklist", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: candidate.name,
            employerName: candidate.site,
            language: candidate.language,
            ...(organizationId ? { organizationId } : {}),
          }),
        })
        if (!createResponse.ok) {
          setError(createResponse.status === 403 ? copy.forbidden : copy.hiringFailed)
          return
        }
        const body = await createResponse.json() as { caseId?: string; invitePath?: string | null }
        if (!body.caseId || !body.invitePath) {
          setError(copy.hiringFailed)
          return
        }
        const createdOnboarding = { caseId: body.caseId, invitePath: body.invitePath }
        onboarding = createdOnboarding
        setOnboardingCases((current) => ({ ...current, [candidate.id]: createdOnboarding }))
      }

      const response = await fetch("/api/horizon/welcome-desk/hiring", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId: candidate.id, stage: "onboarding", caseId: onboarding.caseId }),
      })
      if (!response.ok) {
        setError(copy.hiringFailed)
        return
      }
      setCandidates((current) => current.map((item) =>
        item.id === candidate.id ? { ...item, stage: "onboarding" } : item,
      ))
      const target = `${window.location.origin}/${candidate.language}${onboarding.invitePath}`
      try {
        await navigator.clipboard.writeText(target)
        setCopiedId(candidate.id)
      } catch {
        setError(copy.failed)
      }
      await load()
    } catch {
      setError(copy.hiringFailed)
    } finally {
      setPendingCandidateId(null)
    }
  }

  async function sendLiveReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = liveReply.trim()
    if (!liveCaseId || !text || liveReplyPending) return
    setLiveReplyPending(true)
    setError(null)
    try {
      const response = await fetch("/api/horizon/welcome-desk/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: liveCaseId, text }),
      })
      if (!response.ok) {
        setError(copy.failed)
        return
      }
      setLiveReply("")
      await Promise.all([loadLiveMessages(liveCaseId), loadLiveWorkers()])
    } catch {
      setError(copy.failed)
    } finally {
      setLiveReplyPending(false)
    }
  }

  const selectedCase = cases.find((item) => item.id === selectedCaseId) ?? null
  const stageLabels = {
    new: copy.candidateNew,
    screening: copy.candidateScreening,
    offer: copy.candidateOffer,
    hired: copy.candidateHired,
  } satisfies Record<Exclude<CandidateStage, "onboarding">, string>
  const liveSites = [...new Set(liveWorkers.map((worker) => worker.site).filter(Boolean))]
  const visibleLiveWorkers = liveWorkers.filter((worker) =>
    !liveSiteFilter || worker.site === liveSiteFilter,
  )
  const liveAlerts = liveWorkers.filter((worker) =>
    worker.statusTag === "issue" || worker.latestSenderRole === "worker",
  ).length
  const selectedLiveWorker = liveWorkers.find((worker) => worker.caseId === liveCaseId) ?? null
  const liveStatusLabel = (status: LiveWorker["statusTag"]) => {
    if (status === "on_site") return copy.liveStatusOnSite
    if (status === "issue") return copy.liveStatusIssue
    if (status === "done") return copy.liveStatusDone
    return "—"
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-52 shrink-0 flex-col border-r border-border md:flex">
        <div className="flex h-14 items-center border-b border-border px-4 text-sm font-semibold tracking-tight">
          {copy.appName}
        </div>
        <nav className="p-2">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setView("team")}
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                view === "team" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/60",
              )}
            >
              <Users className="size-4" aria-hidden="true" />
              {copy.navTeam}
            </button>
            <button
              type="button"
              onClick={() => setView("hiring")}
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                view === "hiring" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/60",
              )}
            >
              <BriefcaseBusiness className="size-4" aria-hidden="true" />
              {copy.navHiring}
            </button>
            <button
              type="button"
              onClick={() => setView("live")}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium",
                view === "live" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/60",
              )}
            >
              <span className="flex items-center gap-2">
                <MessageCircle className="size-4" aria-hidden="true" />
                {copy.navLiveOps}
              </span>
              {liveAlerts > 0 ? <Badge variant="destructive" className="h-5 min-w-5 justify-center px-1">{liveAlerts}</Badge> : null}
            </button>
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {view === "team" ? copy.title : view === "hiring" ? copy.hiringTitle : copy.liveTitle}
          </h1>
          {view === "team" ? <Button onClick={() => setDialogOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            {copy.addEmployee}
          </Button> : view === "hiring" ? (
            <Button onClick={() => setCandidateDialogOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              {copy.addCandidate}
            </Button>
          ) : null}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6">
          {error ? <p role="alert" className="mb-4 text-sm text-destructive">{error}</p> : null}
          <nav className="mb-5 grid grid-cols-3 gap-2 md:hidden" aria-label={copy.appName}>
            <Button variant={view === "team" ? "default" : "outline"} size="sm" className="px-2 text-xs" onClick={() => setView("team")}>
              <Users className="size-4" aria-hidden="true" />
              {copy.navTeam}
            </Button>
            <Button variant={view === "hiring" ? "default" : "outline"} size="sm" className="px-2 text-xs" onClick={() => setView("hiring")}>
              <BriefcaseBusiness className="size-4" aria-hidden="true" />
              {copy.navHiring}
            </Button>
            <Button variant={view === "live" ? "default" : "outline"} size="sm" className="px-2 text-xs" onClick={() => setView("live")}>
              <MessageCircle className="size-4" aria-hidden="true" />
              {copy.navLiveOps}
              {liveAlerts > 0 ? <span className="ml-1 rounded-full bg-destructive px-1.5 text-[10px] text-destructive-foreground">{liveAlerts}</span> : null}
            </Button>
          </nav>

          {view === "team" ? (
            cases.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                {copy.empty}
              </p>
            ) : (
              <ul className="space-y-2">
                {cases.map((item) => {
                  const lang = workerLanguageOf(item.language)
                  return (
                    <li key={item.id} className="paper flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                      <button
                        type="button"
                        aria-label={`${displayName(item.title)}, ${copy.details}`}
                        onClick={() => setSelectedCaseId(item.id)}
                        className="min-w-40 flex-1 text-left"
                      >
                        <span className="block truncate text-sm font-semibold">{displayName(item.title)}</span>
                        {item.institution ? (
                          <span className="block truncate text-xs text-muted-foreground">{item.institution}</span>
                        ) : null}
                      </button>

                      <Badge variant="outline" className="font-mono text-[11px]">
                        {lang.toUpperCase()}
                      </Badge>

                      <div className="flex flex-wrap items-center gap-1">
                        {item.checklist.map((step) => {
                          const stepLabel =
                            checklistSteps.find((entry) => entry.key === step.key)?.label[lang] ?? step.key
                          return (
                            <button
                              key={step.key}
                              type="button"
                              onClick={() => void cycleStatus(item.id, step.key, step.status)}
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-75",
                                PILL_STYLES[step.status],
                              )}
                            >
                              {stepLabel}
                              <span className="sr-only">{labels[step.status]}</span>
                            </button>
                          )
                        })}
                      </div>

                      <div className="flex items-center gap-1 md:ml-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void copyInvite(item.id, false)}
                        >
                          {copiedId === item.id ? (
                            <Check className="size-4 text-primary" aria-hidden="true" />
                          ) : (
                            <Link2 className="size-4" aria-hidden="true" />
                          )}
                          {copiedId === item.id ? copy.copied : copy.copyLink}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={copy.newLink}
                          onClick={() => void copyInvite(item.id, true)}
                        >
                          <RefreshCw className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )
          ) : view === "hiring" ? (
            candidatesLoading ? (
              <p className="text-sm text-muted-foreground">{copy.loadingCandidates}</p>
            ) : candidates.filter((candidate) => candidate.stage !== "onboarding").length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                {copy.hiringEmpty}
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-4">
                {PIPELINE_STAGES.map((stage) => (
                  <section key={stage} className="min-w-0 rounded-lg bg-muted/40 p-3">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-semibold">{stageLabels[stage]}</h2>
                      <Badge variant="secondary">
                        {candidates.filter((candidate) => candidate.stage === stage).length}
                      </Badge>
                    </div>
                    <div className="space-y-3">
                      {candidates.filter((candidate) => candidate.stage === stage).map((candidate) => (
                        <article key={candidate.id} className="rounded-lg border border-border bg-card p-3 shadow-sm">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="min-w-0 truncate text-sm font-semibold">{candidate.name}</h3>
                            <Badge variant="outline" className="font-mono text-[11px]">
                              {candidate.language.toUpperCase()}
                            </Badge>
                          </div>
                          <p className="mt-1 truncate text-xs text-muted-foreground">{candidate.role}</p>
                          <p className="truncate text-xs text-muted-foreground">{candidate.site}</p>
                          <p className="mt-2 truncate text-xs">{candidate.contact}</p>
                          <label className="sr-only" htmlFor={`candidate-stage-${candidate.id}`}>{copy.candidateStage}</label>
                          <select
                            id={`candidate-stage-${candidate.id}`}
                            value={candidate.stage}
                            onChange={(event) => void changeCandidateStage(
                              candidate.id,
                              event.target.value as Exclude<CandidateStage, "onboarding">,
                            )}
                            className="mt-3 w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
                          >
                            {PIPELINE_STAGES.map((option) => (
                              <option key={option} value={option}>{stageLabels[option]}</option>
                            ))}
                          </select>
                          <Button
                            className="mt-2 w-full"
                            size="sm"
                            onClick={() => void moveCandidateToOnboarding(candidate)}
                            disabled={pendingCandidateId === candidate.id}
                          >
                            {pendingCandidateId === candidate.id
                              ? copy.movingToOnboarding
                              : copiedId === candidate.id
                                ? copy.copied
                                : copy.moveToOnboarding}
                          </Button>
                        </article>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )
          ) : (
            <div className="grid min-h-[65vh] gap-4 lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.8fr)]">
              <section className="flex min-h-0 flex-col rounded-lg border border-border bg-card">
                <div className="flex items-center justify-between gap-2 border-b border-border p-3">
                  <h2 className="text-sm font-semibold">{copy.navLiveOps}</h2>
                  <label className="sr-only" htmlFor="live-ops-site">{copy.liveSite}</label>
                  <select
                    id="live-ops-site"
                    value={liveSiteFilter}
                    onChange={(event) => setLiveSiteFilter(event.target.value)}
                    className="max-w-40 rounded-md border border-input bg-background px-2 py-1.5 text-xs"
                  >
                    <option value="">{copy.liveAllSites}</option>
                    {liveSites.map((site) => <option key={site} value={site}>{site}</option>)}
                  </select>
                </div>
                {visibleLiveWorkers.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted-foreground">{copy.liveEmpty}</p>
                ) : (
                  <ul className="space-y-1 p-2">
                    {visibleLiveWorkers.map((worker) => {
                      const alert = worker.statusTag === "issue" || worker.latestSenderRole === "worker"
                      return (
                        <li key={worker.caseId}>
                          <button
                            type="button"
                            onClick={() => setLiveCaseId(worker.caseId)}
                            className={cn(
                              "w-full rounded-md border p-3 text-left transition-colors",
                              liveCaseId === worker.caseId ? "border-primary/40 bg-accent" : "border-transparent hover:bg-muted",
                            )}
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold">{worker.name}</span>
                              <span className="flex items-center gap-1">
                                <Badge variant="outline" className="font-mono text-[10px]">{worker.language.toUpperCase()}</Badge>
                                {alert ? <span aria-label={copy.liveStatusIssue} className="size-2 rounded-full bg-destructive" /> : null}
                              </span>
                            </span>
                            <span className="mt-1 flex items-center justify-between gap-2">
                              <span className="truncate text-xs text-muted-foreground">{worker.site || copy.siteUnknown}</span>
                              <span className={cn(
                                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                                worker.statusTag === "issue" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                                  : worker.statusTag === "done" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                    : worker.statusTag === "on_site" ? "bg-sky-500/15 text-sky-700 dark:text-sky-400"
                                      : "bg-muted text-muted-foreground",
                              )}>{liveStatusLabel(worker.statusTag)}</span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              <section className="flex min-h-0 flex-col rounded-lg border border-border bg-card">
                {selectedLiveWorker ? (
                  <>
                    <header className="flex items-center justify-between gap-3 border-b border-border p-4">
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold">{selectedLiveWorker.name}</h2>
                        <p className="truncate text-xs text-muted-foreground">{selectedLiveWorker.site}</p>
                      </div>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {selectedLiveWorker.language.toUpperCase()}
                      </Badge>
                    </header>
                    <div className="flex-1 space-y-3 overflow-y-auto p-4">
                      {liveMessages.length === 0 ? (
                        <p className="py-12 text-center text-sm text-muted-foreground">{copy.liveEmpty}</p>
                      ) : liveMessages.map((message) => (
                        <article key={message.id} className={cn(
                          "max-w-[92%] rounded-lg border p-3",
                          message.sender_role === "manager" ? "ml-auto border-primary/20 bg-primary/5" : "border-border bg-muted/50",
                        )}>
                          {message.status_tag ? (
                            <p className={cn(
                              "mb-1 text-xs font-semibold",
                              message.status_tag === "issue" ? "text-amber-700 dark:text-amber-400"
                                : message.status_tag === "done" ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-sky-700 dark:text-sky-400",
                            )}>{liveStatusLabel(message.status_tag)}</p>
                          ) : null}
                          <p className="whitespace-pre-wrap text-sm font-medium">
                            {message.sender_role === "worker"
                              ? message.translated_text_de || copy.liveTranslationFallback
                              : message.original_text}
                          </p>
                          {message.sender_role === "worker" && message.original_lang !== "de" ? (
                            <div className="mt-2">
                              <button
                                type="button"
                                className="text-[11px] text-muted-foreground underline-offset-2 hover:underline"
                                onClick={() => setLiveOriginalVisible((current) => ({
                                  ...current,
                                  [message.id]: !current[message.id],
                                }))}
                              >
                                {liveOriginalVisible[message.id] ? copy.liveHideOriginal : copy.liveShowOriginal}
                              </button>
                              {liveOriginalVisible[message.id] ? (
                                <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
                                  {copy.liveOriginal}: {message.original_text}
                                </p>
                              ) : null}
                            </div>
                          ) : null}
                          <p className="mt-2 text-[10px] text-muted-foreground">
                            {message.sender_role === "worker" ? copy.liveWorkerLabel : copy.liveManagerLabel}
                            {" · "}
                            {new Date(message.created_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </article>
                      ))}
                    </div>
                    <form onSubmit={(event) => void sendLiveReply(event)} className="flex items-end gap-2 border-t border-border p-3">
                      <label className="sr-only" htmlFor="live-ops-reply">{copy.liveReply}</label>
                      <textarea
                        id="live-ops-reply"
                        value={liveReply}
                        onChange={(event) => setLiveReply(event.target.value)}
                        maxLength={2000}
                        rows={2}
                        placeholder={copy.liveReply}
                        className="min-h-11 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm"
                      />
                      <Button type="submit" size="icon" aria-label={copy.liveSend} disabled={liveReplyPending || !liveReply.trim()}>
                        <Send className="size-4" aria-hidden="true" />
                      </Button>
                    </form>
                  </>
                ) : (
                  <p className="m-auto p-6 text-center text-sm text-muted-foreground">{copy.liveSelectWorker}</p>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.dialogTitle}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              void createCase()
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="horizon-manager-name">{copy.name}</Label>
              <Input
                id="horizon-manager-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-manager-site">{copy.site}</Label>
              <Input
                id="horizon-manager-site"
                value={employer}
                onChange={(event) => setEmployer(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-manager-language">{copy.language}</Label>
              <select
                id="horizon-manager-language"
                value={language}
                onChange={(event) => setLanguage(event.target.value as "bg" | "de" | "ro")}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="bg">BG</option>
                <option value="ro">RO</option>
                <option value="de">DE</option>
              </select>
            </div>
            {orgs.length > 1 ? (
              <div className="space-y-1.5">
                <Label htmlFor="horizon-manager-org">{copy.organization}</Label>
                <select
                  id="horizon-manager-org"
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="" />
                  {orgs.map((org) => (
                    <option key={org.organizationId} value={org.organizationId}>
                      {org.organizationId}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending ? copy.creating : copy.create}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={candidateDialogOpen} onOpenChange={setCandidateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.candidateDialogTitle}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              void createCandidate()
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="horizon-candidate-name">{copy.candidateName}</Label>
              <Input
                id="horizon-candidate-name"
                value={candidateForm.name}
                onChange={(event) => setCandidateForm((current) => ({ ...current, name: event.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-candidate-role">{copy.candidateRole}</Label>
              <Input
                id="horizon-candidate-role"
                value={candidateForm.role}
                onChange={(event) => setCandidateForm((current) => ({ ...current, role: event.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-candidate-site">{copy.candidateSite}</Label>
              <Input
                id="horizon-candidate-site"
                value={candidateForm.site}
                onChange={(event) => setCandidateForm((current) => ({ ...current, site: event.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-candidate-language">{copy.language}</Label>
              <select
                id="horizon-candidate-language"
                value={candidateForm.language}
                onChange={(event) => setCandidateForm((current) => ({
                  ...current,
                  language: event.target.value as CandidateIntake["language"],
                }))}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="bg">BG</option>
                <option value="ro">RO</option>
                <option value="de">DE</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-candidate-contact">{copy.candidateContact}</Label>
              <Input
                id="horizon-candidate-contact"
                value={candidateForm.contact}
                onChange={(event) => setCandidateForm((current) => ({ ...current, contact: event.target.value }))}
                required
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={candidatePending}>
                {candidatePending ? copy.candidateCreating : copy.candidateCreate}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Sheet open={Boolean(selectedCase)} onOpenChange={(open) => {
        if (!open) setSelectedCaseId(null)
      }}>
        <SheetContent side="right" showCloseButton={false} className="w-full overflow-y-auto sm:max-w-lg">
          {selectedCase ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={copy.close}
                onClick={() => setSelectedCaseId(null)}
                className="absolute right-3 top-3"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
              <SheetHeader className="border-b border-border pr-12">
                <SheetTitle>{displayName(selectedCase.title)}</SheetTitle>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>{selectedCase.institution ?? copy.siteUnknown}</span>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {workerLanguageOf(selectedCase.language).toUpperCase()}
                  </Badge>
                </div>
              </SheetHeader>
              <div className="space-y-6 p-4">
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => void copyInvite(selectedCase.id, false)}>
                    {copiedId === selectedCase.id ? (
                      <Check className="size-4 text-primary" aria-hidden="true" />
                    ) : (
                      <Link2 className="size-4" aria-hidden="true" />
                    )}
                    {copiedId === selectedCase.id ? copy.copied : copy.copyLink}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void copyInvite(selectedCase.id, true)}>
                    <RefreshCw className="size-4" aria-hidden="true" />
                    {copy.newLink}
                  </Button>
                </div>

                <section>
                  <h2 className="mb-3 text-sm font-semibold">{copy.checklist}</h2>
                  <div className="space-y-2">
                    {selectedCase.checklist.map((step) => {
                      const lang = workerLanguageOf(selectedCase.language)
                      const stepLabel = checklistSteps.find((entry) => entry.key === step.key)?.label[lang] ?? step.key
                      return (
                        <div key={step.key} className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
                          <span className="min-w-0 truncate text-sm">{stepLabel}</span>
                          <select
                            aria-label={`${stepLabel}: ${labels[step.status]}`}
                            value={step.status}
                            onChange={(event) => void setStatus(
                              selectedCase.id,
                              step.key,
                              event.target.value as ChecklistStatus,
                            )}
                            className={cn(
                              "shrink-0 rounded-full border-0 px-2 py-1 text-xs font-medium",
                              PILL_STYLES[step.status],
                            )}
                          >
                            {STATUS_CYCLE.map((status) => (
                              <option key={status} value={status}>{labels[status]}</option>
                            ))}
                          </select>
                        </div>
                      )
                    })}
                  </div>
                </section>

                <section>
                  <h2 className="mb-3 text-sm font-semibold">{copy.documents}</h2>
                  {documentsLoading ? (
                    <p className="text-sm text-muted-foreground">{copy.loadingDocuments}</p>
                  ) : documentsFailed ? (
                    <p role="alert" className="text-sm text-destructive">{copy.failed}</p>
                  ) : documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{copy.noDocuments}</p>
                  ) : (
                    <ul className="space-y-2">
                      {documents.map((document) => (
                        <li key={document.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
                          <span className="min-w-0 truncate text-sm" title={document.name}>{document.name}</span>
                          <span className="flex shrink-0 gap-1">
                            <a
                              className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                              aria-label={copy.viewDocument}
                              href={document.viewUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <ExternalLink className="size-4" aria-hidden="true" />
                            </a>
                            <a
                              className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                              aria-label={copy.downloadDocument}
                              href={document.downloadUrl}
                            >
                              <Download className="size-4" aria-hidden="true" />
                            </a>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}
