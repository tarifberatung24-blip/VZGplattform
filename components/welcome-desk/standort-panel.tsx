"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { BriefcaseBusiness, GraduationCap, LayoutGrid, MessageCircle, ShieldCheck, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { siteCopy, statusLabel } from "@/lib/welcome-desk/pilot-copy"
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client"
import type { TemplateSendPayload } from "@/lib/welcome-desk/message-templates"
import { ManagerSidebar } from "./manager/sidebar"
import { TrainingCenter } from "./manager/training-center"
import { trainingStaffCopy } from "@/lib/welcome-desk/training-copy"
import { ComplianceOverview } from "./manager/compliance-overview"
import { complianceCopy } from "@/lib/welcome-desk/compliance-copy"
import { ManagerTopbar } from "./manager/topbar"
import { ManagerOverview } from "./manager/overview"
import { ManagerPeople } from "./manager/people"
import { ManagerHiring } from "./manager/hiring"
import { NotificationsInbox } from "./manager/notifications-inbox"
import { ManagerLive } from "./manager/live"
import { ManagerCaseSheet } from "./manager/case-sheet"
import { ManagerCandidateDialog, ManagerCsvImportDialog, ManagerEmployeeDialog } from "./manager/dialogs"
import { ManagerCandidateDocumentsDialog } from "./manager/candidate-documents-dialog"
import { useCandidateDocuments } from "./manager/use-candidate-documents"
import {
  STATUS_CYCLE,
  type Candidate,
  type CandidateIntake,
  type CaseDocument,
  type ChecklistItem,
  type LiveMessage,
  type LiveWorker,
  type ManagerView,
  type Org,
  type SiteCase,
} from "./manager/types"

/**
 * Horizon Manager: the employer workspace for one site's onboarding.
 * Four views (Overview, People, Hiring, Live Ops) rendered by sub-components
 * in ./manager. UI language follows the route locale — German by default,
 * Bulgarian under /bg. No manual language switcher.
 */
export function StandortPanel({ locale }: { locale: string }) {
  const isBg = locale === "bg"
  const copy = isBg ? siteCopy.bg : siteCopy.de
  const trainingCopy = isBg ? trainingStaffCopy.bg : trainingStaffCopy.de
  const complianceText = isBg ? complianceCopy.bg : complianceCopy.de
  const labels = isBg ? statusLabel.bg : statusLabel.de
  const [cases, setCases] = useState<SiteCase[]>([])
  const [orgs, setOrgs] = useState<Org[]>([])
  const [viewerId, setViewerId] = useState<string | null>(null)
  const [view, setView] = useState<ManagerView>("overview")
  const [query, setQuery] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [name, setName] = useState("")
  const [employer, setEmployer] = useState("")
  const [language, setLanguage] = useState<"bg" | "de" | "ro">("bg")
  const [organizationId, setOrganizationId] = useState("")
  const [candidateOrganizationId, setCandidateOrganizationId] = useState("")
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
  const [candidatesRefreshKey, setCandidatesRefreshKey] = useState(0)
  const [candidateDialogOpen, setCandidateDialogOpen] = useState(false)
  const [csvImportOpen, setCsvImportOpen] = useState(false)
  const [csvImportPending, setCsvImportPending] = useState(false)
  const [candidateForm, setCandidateForm] = useState<CandidateIntake>({
    name: "",
    role: "",
    site: "",
    language: "bg",
    contact: "",
  })
  const [candidatePending, setCandidatePending] = useState(false)
  const [pendingCandidateId, setPendingCandidateId] = useState<string | null>(null)
  const [liveWorkers, setLiveWorkers] = useState<LiveWorker[]>([])
  const [liveCaseId, setLiveCaseId] = useState<string | null>(null)
  const [liveMessages, setLiveMessages] = useState<LiveMessage[]>([])
  const [liveSiteFilter, setLiveSiteFilter] = useState("")
  const [liveReply, setLiveReply] = useState("")
  const [liveReplyPending, setLiveReplyPending] = useState(false)
  const [liveOriginalVisible, setLiveOriginalVisible] = useState<Record<string, boolean>>({})
  const hiringOrgs = orgs.filter((org) => org.role === "owner" || org.role === "admin")
  const canManageHiring = hiringOrgs.length > 0
  const candidateDocs = useCandidateDocuments(setError, copy.failed)

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/horizon/welcome-desk/checklist", { cache: "no-store" })
      if (!response.ok) { setError(copy.failed); return }
      const body = await response.json() as { cases?: SiteCase[]; organizations?: Org[] | null; viewerId?: string | null }
      setCases(body.cases ?? [])
      setViewerId(typeof body.viewerId === "string" ? body.viewerId : null)
      const nextOrgs = body.organizations ?? []
      setOrgs(nextOrgs)
      setOrganizationId((current) => nextOrgs.length === 1 ? nextOrgs[0].organizationId : nextOrgs.some((org) => org.organizationId === current) ? current : "")
      const nextHiringOrgs = nextOrgs.filter((org) => org.role === "owner" || org.role === "admin")
      setCandidateOrganizationId((current) => nextHiringOrgs.length === 1 ? nextHiringOrgs[0].organizationId : nextHiringOrgs.some((org) => org.organizationId === current) ? current : "")
    } catch { setError(copy.failed) }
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
    if (!canManageHiring) {
      setCandidates([])
      setCandidatesLoading(false)
      return
    }
    if (view !== "hiring" && view !== "overview") return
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
  }, [canManageHiring, candidatesRefreshKey, copy.failed, view])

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
    if (view !== "overview") return
    void loadLiveWorkers()
  }, [loadLiveWorkers, view])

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
    if (!selectedCaseId) { setDocuments([]); setDocumentsFailed(false); return }
    let active = true
    setDocumentsLoading(true)
    setDocumentsFailed(false)
    void fetch(`/api/horizon/welcome-desk/checklist/${selectedCaseId}/documents`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Document links unavailable")
        return await response.json() as { documents?: CaseDocument[] }
      })
      .then((body) => { if (active) setDocuments(body.documents ?? []) })
      .catch(() => { if (active) setDocumentsFailed(true) })
      .finally(() => { if (active) setDocumentsLoading(false) })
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

  async function cycleStatus(caseId: string, stepKey: string, status: ChecklistItem["status"]) {
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(status) + 1) % STATUS_CYCLE.length]
    await setStatus(caseId, stepKey, next)
  }

  async function setStatus(caseId: string, stepKey: string, status: ChecklistItem["status"]) {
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

  function workerLanguageOf(value: string): "bg" | "de" | "ro" {
    return value === "de" || value === "ro" ? value : "bg"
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

  /** Revokes the worker link at once (audit L3). The staff confirms in the case sheet first. */
  async function revokeInvite(caseId: string): Promise<boolean> {
    setError(null)
    const response = await fetch("/api/horizon/welcome-desk/invite", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId }),
    }).catch(() => null)
    if (!response?.ok) {
      setError(copy.failed)
      return false
    }
    setInvitePaths((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== caseId)))
    return true
  }

  async function createCandidate() {
    setCandidatePending(true)
    setError(null)
    try {
      const response = await fetch("/api/horizon/welcome-desk/hiring", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...candidateForm,
          organizationId: candidateOrganizationId,
        }),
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

  async function importHiringCsv(file: File): Promise<string | null> {
    if (csvImportPending) return null
    setCsvImportPending(true)
    setError(null)
    const form = new FormData()
    form.set("file", file)
    if (candidateOrganizationId) form.set("organizationId", candidateOrganizationId)
    try {
      const response = await fetch("/api/horizon/welcome-desk/hiring/import", {
        method: "POST",
        body: form,
      })
      const body = await response.json().catch(() => null) as {
        code?: string
        imported?: unknown
        skipped?: unknown
        rejected?: unknown
      } | null
      if (!response.ok) {
        setError(body?.code === "WELCOME_DESK_ORGANIZATION_REQUIRED"
          ? copy.csvImportOrganizationRequired
          : body?.code === "WELCOME_DESK_HIRING_FORBIDDEN" || body?.code === "WELCOME_DESK_ORG_FORBIDDEN"
            ? copy.forbidden
            : response.status === 400 || response.status === 413
              ? copy.csvImportInvalid
              : copy.failed)
        return null
      }
      const imported = body?.imported
      const skipped = body?.skipped
      const rejected = body?.rejected
      if (
        typeof imported !== "number" || !Number.isInteger(imported) ||
        typeof skipped !== "number" || !Number.isInteger(skipped) ||
        !Array.isArray(rejected)
      ) {
        setError(copy.failed)
        return null
      }
      setCandidatesRefreshKey((current) => current + 1)
      return copy.csvImportSummary(imported, skipped, rejected.length)
    } catch {
      setError(copy.failed)
      return null
    } finally {
      setCsvImportPending(false)
    }
  }

  async function changeCandidateStage(candidateId: string, stage: Candidate["stage"]) {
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
      // One server-side transition: the route creates or recovers the case from
      // the candidate id, so a retry can never provision a second case even if
      // this component was reloaded and lost its local state.
      const response = await fetch("/api/horizon/welcome-desk/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId: candidate.id }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { code?: string; missing?: string[] } | null
        if (body?.code === "REGULATED_SECTOR_PAPER_FORMS_REQUIRED") {
          const labels: Record<string, string> = {
            nachwg_section_2_1_contract: copy.paperFormNachwg,
            schwarzarb_section_2a_notice: copy.paperFormSchwarzArbG,
          }
          const missing = (body.missing ?? []).map((key) => labels[key] ?? key)
          setError(missing.length > 0 ? `${copy.regulatedSectorBlocked} ${missing.join(" · ")}` : copy.regulatedSectorBlocked)
          return
        }
        setError(response.status === 403 ? copy.forbidden : copy.hiringFailed)
        return
      }
      const body = await response.json() as {
        outcome?: string
        caseId?: string
        candidate?: Candidate
        invitePath?: string | null
      }
      if (body.candidate) {
        setCandidates((current) => current.map((item) => item.id === candidate.id ? body.candidate! : item))
      } else {
        setCandidates((current) => current.map((item) =>
          item.id === candidate.id ? { ...item, stage: "onboarding" } : item,
        ))
      }
      if (body.invitePath) {
        const target = `${window.location.origin}/${candidate.language}${body.invitePath}`
        try {
          await navigator.clipboard.writeText(target)
          setCopiedId(candidate.id)
        } catch {
          setError(copy.failed)
        }
      }
      await load()
    } catch {
      setError(copy.hiringFailed)
    } finally {
      setPendingCandidateId(null)
    }
  }

  async function sendLiveReply(event: FormEvent<HTMLFormElement>, template?: TemplateSendPayload) {
    event.preventDefault()
    const text = liveReply.trim()
    if (!liveCaseId || (!template && !text) || liveReplyPending) return
    setLiveReplyPending(true)
    setError(null)
    try {
      const response = await fetch("/api/horizon/welcome-desk/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(template ? { caseId: liveCaseId, ...template } : { caseId: liveCaseId, text }),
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
  const liveAlerts = liveWorkers.filter((worker) =>
    worker.statusTag === "issue" || worker.latestSenderRole === "worker",
  ).length
  const hiringCount = candidates.filter((candidate) => candidate.stage !== "onboarding").length
  const liveSites = [...new Set(liveWorkers.map((worker) => worker.site).filter(Boolean))]
  const viewTitle = view === "overview" ? copy.overviewTitle
    : view === "people" ? copy.title
      : view === "hiring" ? copy.hiringTitle
        : view === "training" ? trainingCopy.title
          : view === "compliance" ? complianceText.title
            : copy.liveTitle

  function jumpToLive(caseId: string) {
    setLiveCaseId(caseId)
    setView("live")
  }

  const mobileNav = [
    { key: "overview" as const, label: copy.navOverview, icon: LayoutGrid, count: 0 },
    { key: "people" as const, label: copy.navPeople, icon: Users, count: 0 },
    ...(canManageHiring ? [{ key: "hiring" as const, label: copy.navHiring, icon: BriefcaseBusiness, count: hiringCount }] : []),
    { key: "live" as const, label: copy.navLiveOps, icon: MessageCircle, count: liveAlerts },
    { key: "training" as const, label: trainingCopy.nav, icon: GraduationCap, count: 0 },
    { key: "compliance" as const, label: complianceText.nav, icon: ShieldCheck, count: 0 },
  ]
  const mobileNavGrid = mobileNav.length === 6 ? "grid-cols-3 sm:grid-cols-6"
    : mobileNav.length === 5 ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-4"

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <ManagerSidebar
        copy={copy}
        view={view}
        hiringCount={hiringCount}
        canManageHiring={canManageHiring}
        liveAlerts={liveAlerts}
        trainingLabel={trainingCopy.nav}
        complianceLabel={complianceText.nav}
        onViewChange={setView}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <ManagerTopbar
          copy={copy}
          viewTitle={viewTitle}
          query={query}
          onQueryChange={setQuery}
          liveAlerts={liveAlerts}
          onOpenAlerts={() => setView("live")}
          ctaLabel={view === "hiring" ? copy.addCandidate : view === "live" || view === "training" || view === "compliance" ? null : copy.addEmployee}
          onCta={view === "hiring" ? () => setCandidateDialogOpen(true) : view === "live" || view === "training" || view === "compliance" ? null : () => setDialogOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6">
          {error ? (
            <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <nav className={`mb-5 grid ${mobileNavGrid} gap-2 md:hidden`} aria-label={copy.appName}>
            {mobileNav.map(({ key, label, icon: Icon, count }) => (
              <Button
                key={key}
                variant={view === key ? "default" : "outline"}
                size="sm"
                className="relative px-2 text-xs"
                onClick={() => setView(key)}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="truncate">{label}</span>
                {count > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                    {count}
                  </span>
                ) : null}
              </Button>
            ))}
          </nav>

          {view === "overview" ? (
            <ManagerOverview
              copy={copy}
              locale={locale}
              cases={cases}
              liveWorkers={liveWorkers}
              candidates={candidates}
              query={query}
              onOpenCase={setSelectedCaseId}
              onJumpLive={jumpToLive}
              onOpenLive={() => setView("live")}
              onAddCandidate={canManageHiring ? () => setCandidateDialogOpen(true) : undefined}
            />
          ) : view === "people" ? (
            <ManagerPeople
              copy={copy}
              locale={locale}
              cases={cases}
              query={query}
              copiedId={copiedId}
              viewerId={viewerId}
              onOpenCase={setSelectedCaseId}
              onCycleStatus={(caseId, stepKey, status) => void cycleStatus(caseId, stepKey, status)}
              onCopyInvite={(caseId) => void copyInvite(caseId, false)}
              onNewLink={(caseId) => void copyInvite(caseId, true)}
            />
          ) : view === "training" ? (
            <TrainingCenter locale={locale} cases={cases} orgs={orgs} />
          ) : view === "compliance" ? (
            <ComplianceOverview locale={locale} cases={cases} />
          ) : view === "hiring" ? (
            <ManagerHiring
              copy={copy}
              candidates={candidates}
              loading={candidatesLoading}
              copiedId={copiedId}
              pendingCandidateId={pendingCandidateId}
              onOpenCsvImport={() => {
                setError(null)
                setCsvImportOpen(true)
              }}
              onDownloadCsvTemplate={() => {
                const blob = new Blob(["name,role,site,language,contact\r\n"], { type: "text/csv;charset=utf-8" })
                const url = URL.createObjectURL(blob)
                const link = document.createElement("a")
                link.href = url
                link.download = "welcome-desk-hiring-template.csv"
                link.click()
                window.setTimeout(() => URL.revokeObjectURL(url), 0)
              }}
              onChangeStage={(candidateId, stage) => void changeCandidateStage(candidateId, stage)}
              onMoveToOnboarding={(candidate) => void moveCandidateToOnboarding(candidate)}
              onOpenDocuments={(candidate) => void candidateDocs.openDialog(candidate)}
            />
          ) : (
            <div className="space-y-4">
              <NotificationsInbox locale={locale} />
            <ManagerLive
              copy={copy}
              locale={locale}
              workers={liveWorkers}
              caseId={liveCaseId}
              messages={liveMessages}
              siteFilter={liveSiteFilter}
              sites={liveSites}
              reply={liveReply}
              replyPending={liveReplyPending}
              originalVisible={liveOriginalVisible}
              query={query}
              onSelectCase={setLiveCaseId}
              onSiteFilter={setLiveSiteFilter}
              onReplyChange={setLiveReply}
              onSendReply={(event) => void sendLiveReply(event)}
              onToggleOriginal={(messageId) =>
                setLiveOriginalVisible((current) => ({ ...current, [messageId]: !current[messageId] }))
              }
            />
            </div>
          )}
        </main>
      </div>

      <ManagerEmployeeDialog
        copy={copy}
        open={dialogOpen}
        pending={pending}
        name={name}
        employer={employer}
        language={language}
        organizationId={organizationId}
        orgs={orgs}
        onOpenChange={setDialogOpen}
        onName={setName}
        onEmployer={setEmployer}
        onLanguage={setLanguage}
        onOrganization={setOrganizationId}
        onSubmit={() => void createCase()}
      />

      <ManagerCandidateDialog
        copy={copy}
        open={candidateDialogOpen}
        pending={candidatePending}
        form={candidateForm}
        organizationId={candidateOrganizationId}
        orgs={hiringOrgs}
        onOpenChange={setCandidateDialogOpen}
        onFormChange={(field, value) =>
          setCandidateForm((current) => ({ ...current, [field]: field === "language" ? (value as "bg" | "de" | "ro") : value }))
        }
        onOrganization={setCandidateOrganizationId}
        onSubmit={() => void createCandidate()}
      />

      <ManagerCsvImportDialog
        copy={copy}
        open={csvImportOpen}
        pending={csvImportPending}
        organizationId={candidateOrganizationId}
        orgs={hiringOrgs}
        onOpenChange={setCsvImportOpen}
        onOrganization={setCandidateOrganizationId}
        onImport={importHiringCsv}
      />

      <ManagerCandidateDocumentsDialog
        copy={copy}
        open={candidateDocs.open}
        candidate={candidateDocs.target}
        documents={candidateDocs.documents}
        events={candidateDocs.events}
        loading={candidateDocs.loading}
        pending={candidateDocs.pending}
        onOpenChange={candidateDocs.setOpen}
        onUpload={candidateDocs.upload}
        onVerify={candidateDocs.verify}
        onDelete={candidateDocs.remove}
        onRequestReview={candidateDocs.requestReview}
        onDecide={candidateDocs.decide}
      />

      <ManagerCaseSheet
        copy={copy}
        locale={locale}
        selectedCase={selectedCase}
        documents={documents}
        documentsLoading={documentsLoading}
        documentsFailed={documentsFailed}
        copiedId={copiedId}
        statusLabels={labels}
        onClose={() => setSelectedCaseId(null)}
        onCopyInvite={(caseId) => void copyInvite(caseId, false)}
        onNewLink={(caseId) => void copyInvite(caseId, true)}
        onRevokeLink={revokeInvite}
        onSetStatus={(caseId, stepKey, status) => void setStatus(caseId, stepKey, status)}
        onChecklistChanged={() => void load()}
      />
    </div>
  )
}
