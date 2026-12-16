"use client"

import { useCallback, useEffect, useReducer, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, Camera, Check, FileText, Paperclip, RefreshCw, SendHorizontal, Settings2, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { ThemeToggle } from "@/components/theme-toggle"
import styles from "./chat-dashboard.module.css"
import { Badge, GlassCard, PillButton, glassSurface, pillClassName, type BadgeTone } from "@/components/ui/desk"
import { DocumentScanner } from "@/components/scanner/document-scanner"
import { cameraSupport } from "@/lib/scanner/camera"
import type { ScanPage } from "@/lib/scanner/session"
import { scannerCopy } from "@/lib/horizon/vollmacht/scanner-copy"
import { scanPagesToPdf } from "@/lib/letters/scan-to-pdf"
import { daysUntil, resolveUrgency, type StoredLetterExplanation, type Urgency } from "@/lib/letters/explanation"
import { CHAT_MESSAGE_MAX } from "@/lib/chat/turn"
import { chatSteps, mentionsLetter } from "@/lib/chat/letter-turn"
import { DOCUMENT_KINDS, type DocumentKind } from "@/lib/chat/document-kind"
import { routeDocument } from "@/lib/chat/document-router"
import { chatReducer, initialChatState, isRunActive, type ChatItem, type DocumentItem, type MissingItem, type TaskItem } from "@/lib/chat/state"
import { firstTaskUiCopy, getFirstTask } from "@/lib/onboarding/first-task"
import dynamic from "next/dynamic"
import { SCHUFA_CATEGORY_LABEL, type SchufaCategory, type SchufaPlan } from "@/lib/schufa/plan"
import { useClaimRequest } from "@/components/chat/use-claim-request"
import { ReplyDraftSend } from "@/components/letters/reply-draft-send"
import { requestLetter, type LetterResult, type Recipient } from "@/app/[locale]/email-generator/generate-letter-client"
import { emailConnectionCopy } from "@/lib/horizon/email/connect-copy"
import type { EditableContractFields } from "@/lib/chat/contract-flow"
import type { CostProfilePrefill } from "@/lib/chat/cost-reduction-flow"

export type ChatEmailConnection = {
  connected: boolean
  email: string | null
  available: boolean
  reconnectRequired: boolean
  unavailableReason: "oauth_not_configured" | "connection_lookup_failed" | null
}

export type ChatEmailCallback = {
  status?: string | null
  error?: string | null
}

export type ChatDashboardProps = {
  firstName?: string | null
  /** Whether the user's Gmail mailbox is connected (connect link + mailto fallback otherwise). */
  gmailConnected?: boolean
  /** The caller's own mailbox connection state; never contains tokens. */
  emailConnection?: ChatEmailConnection | null
  /** The OAuth callback result carried in the URL when returning to the chat. */
  emailCallback?: ChatEmailCallback | null
  /** A service request to attach to the account after sign-up (`?claim=`). */
  claimRequestId?: string | null
  /** The stored conversation of `initialCase`, so a reload or an opened case shows it. */
  initialItems?: ChatItem[]
  /** A case the user continues here (`?case=<id>`), already checked as theirs on the server. */
  initialCase?: { id: string; title: string } | null
  /** The service chosen first in onboarding (`?start=`), validated by the server. */
  startServiceId?: string | null
  /** Profile values used to prefill chat forms; never tokens. */
  costProfile?: CostProfilePrefill | null
  recentCases: Array<{ id: string; title: string }>
  recentLetters: Array<{ id: string; original_filename: string }>
}

const ContractWorkflowCard = dynamic(
  () => import("@/components/chat/contract-workflow-card").then((module) => module.ContractWorkflowCard),
  { ssr: false },
)
const CostReductionCard = dynamic(
  () => import("@/components/chat/cost-reduction-card").then((module) => module.CostReductionCard),
  { ssr: false },
)

const ACCEPT = "application/pdf,image/jpeg,image/png"
// Image-only, so Android Chrome opens the rear camera instead of a file chooser.
const CAMERA_ACCEPT = "image/jpeg,image/png"
const POLL_MS = 6000
const EMAIL_RECIPIENTS: readonly Recipient[] = ["Finanzamt", "Jobcenter", "Familienkasse", "Health Insurance", "Other"]

const urgencyTone: Record<Urgency, BadgeTone> = { high: "negative", medium: "accent", low: "positive" }

type Json = Record<string, unknown>
const asJson = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {})

/**
 * The consumer home: one chat. A photo or file goes in through the composer and
 * comes back as an explanation with the first three steps; a question becomes a
 * run of the Agent Runs Engine that waits for the user's approval before it does
 * anything. Missing information is asked for in the conversation, when it is
 * needed, instead of in a form up front.
 *
 * Files go straight to private storage through the existing upload route; the
 * screen has no file manager. Everything else the old home offered (cases,
 * letters, "Mehr") stays one tap away below the conversation.
 */
export function ChatDashboard({
  firstName,
  claimRequestId,
  initialCase = null,
  initialItems,
  startServiceId = null,
  costProfile = null,
  recentCases,
  recentLetters,
  gmailConnected = false,
  emailConnection = null,
  emailCallback = null,
}: ChatDashboardProps) {
  const { locale, t } = useLanguage()
  const router = useRouter()
  const copy = t.chat
  const [callbackNotice, setCallbackNotice] = useState<EmailCallbackNotice | null>(() => emailCallbackNotice(emailCallback))
  const [state, dispatch] = useReducer(chatReducer, initialChatState, (empty) => {
    if (initialItems?.length) return { items: initialItems }
    const task = startServiceId ? getFirstTask(startServiceId, locale) : null
    if (!task) return empty
    const taskItem: TaskItem = {
      id: `task-${task.serviceId}`,
      kind: "task",
      serviceId: task.serviceId,
      initialMessage: task.initialMessage,
      neededData: task.neededData,
      uploadKind: task.uploadKind,
      phase: "prompt",
      filename: null,
      documentId: null,
      fields: null,
      holderName: null,
      holderDiffers: false,
      holderAcknowledged: false,
      failure: null,
    }
    return { items: [taskItem] }
  })
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [currentCaseId, setCurrentCaseId] = useState<string | null>(initialCase?.id ?? null)
  const [savedContract, setSavedContract] = useState<EditableContractFields | null>(null)
  const caseIdRef = useRef<string | null>(initialCase?.id ?? null)
  const serviceIdRef = useRef<string | null>(startServiceId)
  const taskTargetRef = useRef<string | null>(null)
  const documentFilesRef = useRef<Map<string, File>>(new Map())
  const counter = useRef(0)
  const endRef = useRef<HTMLDivElement | null>(null)
  const claimStatus = useClaimRequest(claimRequestId, locale)
  const connection: ChatEmailConnection = emailConnection ?? {
    connected: gmailConnected,
    email: null,
    available: true,
    reconnectRequired: false,
    unavailableReason: null,
  }
  const connectHref = `/api/integrations/google/connect?returnTo=${encodeURIComponent(
    currentCaseId
      ? `/${locale}/dashboard?case=${currentCaseId}`
      : startServiceId
        ? `/${locale}/dashboard?start=${startServiceId}`
        : `/${locale}/dashboard`,
  )}`

  /** Keeps the conversation across a reload: the case id goes into the address (no navigation). */
  const rememberCase = (id: string) => {
    caseIdRef.current = id
    setCurrentCaseId(id)
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.get("case") !== id) {
        url.searchParams.set("case", id)
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`)
      }
    } catch {
      // The address is only a convenience; the conversation itself is stored server-side.
    }
  }

  useEffect(() => {
    if (!startServiceId) return
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.has("start")) {
        url.searchParams.delete("start")
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`)
      }
    } catch {
      // The address is only a convenience.
    }
  }, [startServiceId])

  useEffect(() => {
    try {
      const url = new URL(window.location.href)
      const status = url.searchParams.get("email")
      const error = url.searchParams.get("email_error")
      if (!status && !error) return
      const notice = emailCallbackNotice({ status, error })
      if (notice) setCallbackNotice(notice)
      url.searchParams.delete("email")
      url.searchParams.delete("email_error")
      router.replace(`${url.pathname}${url.search}${url.hash}`)
    } catch {
      // The address is only a convenience; the card is already shown from the server props.
    }
  }, [router])

  const nextId = () => `item-${(counter.current += 1)}`
  const add = useCallback((item: ChatItem) => dispatch({ type: "add", item }), [])
  const say = useCallback((text: string) => add({ id: nextId(), kind: "assistant", text }), [add])
  const errorText = (code: unknown) =>
    typeof code === "string" && code in copy.errors ? copy.errors[code as keyof typeof copy.errors] : copy.errors.generic

  const name = typeof firstName === "string" && firstName.trim() ? firstName.trim() : null
  const busy = sending || state.items.some(
    (item) =>
      (item.kind === "letter" && (item.phase === "uploading" || item.phase === "reading")) ||
      (item.kind === "document" && (item.phase === "uploading" || item.phase === "reading")) ||
      (item.kind === "task" && (item.phase === "uploading" || item.phase === "reading")),
  )

  async function attachToCase(file: File): Promise<string | null> {
    const form = new FormData()
    form.append("file", file)
    form.append("kind", file.type === "application/pdf" ? "pdf" : "photo")
    form.append("locale", locale)
    if (caseIdRef.current) form.append("caseId", caseIdRef.current)
    if (startServiceId) form.append("serviceId", startServiceId)
    form.append("title", file.name)
    const url = `/api/horizon/cases/${caseIdRef.current ?? "new"}/documents`
    const response = await fetch(url, { method: "POST", body: form })
    const payload = asJson(await response.json().catch(() => null))
    if (response.ok && payload.ok === true && typeof payload.caseId === "string") {
      rememberCase(payload.caseId)
      return payload.caseId
    }
    return typeof payload.caseId === "string" ? payload.caseId : null
  }

  async function routeDocumentItem(id: string, file: File, documentId: string, kind?: DocumentKind) {
    dispatch({
      type: "patch_document",
      id,
      patch: { documentId, phase: "reading", failure: null, result: null, ...(kind ? { documentKind: kind } : {}) },
    })
    try {
      const outcome = await routeDocument({
        file,
        documentId,
        locale,
        caseId: caseIdRef.current,
        serviceId: startServiceId,
        kind,
        attach: kind
          ? undefined
          : async (input) => {
              const caseId = await attachToCase(input.file)
              return { ok: Boolean(caseId), caseId: caseId ?? undefined, error: caseId ? null : "UPLOAD_FAILED" }
            },
      })
      if (outcome.caseId) rememberCase(outcome.caseId)
      if (!outcome.ok) {
        dispatch({ type: "patch_document", id, patch: { phase: "failed", failure: outcome.code, documentKind: outcome.kind } })
        return
      }
      dispatch({ type: "patch_document", id, patch: { phase: "ready", documentKind: outcome.kind, result: outcome.data, failure: null } })
    } catch {
      dispatch({ type: "patch_document", id, patch: { phase: "failed", failure: "unavailable" } })
    }
  }

  async function sendFile(file: File) {
    const id = nextId()
    documentFilesRef.current.set(id, file)
    add({ id, kind: "document", filename: file.name, documentId: null, phase: "uploading", documentKind: null, result: null, failure: null, uploadCode: null })
    try {
      const form = new FormData()
      form.append("file", file)
      const upload = await fetch("/api/documents/upload", { method: "POST", body: form })
      const uploaded = asJson(await upload.json().catch(() => null))
      const document = asJson(uploaded.document)
      if (!upload.ok || typeof document.id !== "string") {
        dispatch({ type: "patch_document", id, patch: { phase: "failed", failure: "upload", uploadCode: typeof uploaded.code === "string" ? uploaded.code : null } })
        return
      }
      await routeDocumentItem(id, file, document.id)
    } catch {
      dispatch({ type: "patch_document", id, patch: { phase: "failed", failure: "unavailable" } })
    }
  }

  async function rerouteDocument(id: string, kind: DocumentKind) {
    const file = documentFilesRef.current.get(id)
    const item = state.items.find((entry): entry is DocumentItem => entry.kind === "document" && entry.id === id)
    if (!file || !item?.documentId) return
    await routeDocumentItem(id, file, item.documentId, kind)
  }

  async function uploadContractTask(taskId: string, file: File) {
    dispatch({
      type: "patch_task",
      id: taskId,
      patch: { phase: "uploading", filename: file.name, failure: null, fields: null, holderDiffers: false, holderName: null, holderAcknowledged: false },
    })
    try {
      const form = new FormData()
      form.append("file", file)
      const upload = await fetch("/api/documents/upload", { method: "POST", body: form })
      const uploaded = asJson(await upload.json().catch(() => null))
      const document = asJson(uploaded.document)
      if (!upload.ok || typeof document.id !== "string") {
        dispatch({ type: "patch_task", id: taskId, patch: { phase: "failed", failure: "upload" } })
        return
      }
      dispatch({ type: "patch_task", id: taskId, patch: { phase: "reading", documentId: document.id } })
      await attachToCase(file)
      const response = await fetch("/api/horizon/onboarding/contract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: document.id,
          locale,
          ...(caseIdRef.current ? { caseId: caseIdRef.current } : {}),
        }),
      })
      const payload = asJson(await response.json().catch(() => null))
      if (response.ok && payload.status === "ready" && typeof payload.caseId === "string") {
        rememberCase(payload.caseId)
        const fields = asJson(payload.fields)
        const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null)
        dispatch({
          type: "patch_task",
          id: taskId,
          patch: {
            phase: "ready",
            documentId: document.id,
            fields: {
              provider: text(fields.provider),
              contractNumber: text(fields.contractNumber),
              customerName: text(fields.customerName),
              startDate: text(fields.startDate),
              endDate: text(fields.endDate),
              noticePeriod: text(fields.noticePeriod),
              cancellationDeadline: text(fields.cancellationDeadline),
            },
            holderName: text(payload.holderName),
            holderDiffers: payload.holderDiffers === true,
          },
        })
        return
      }
      if (typeof payload.caseId === "string") rememberCase(payload.caseId)
      dispatch({ type: "patch_task", id: taskId, patch: { phase: "failed", failure: typeof payload.code === "string" ? payload.code : "failed" } })
    } catch {
      dispatch({ type: "patch_task", id: taskId, patch: { phase: "failed", failure: "failed" } })
    }
  }

  async function sendScan(pages: ScanPage[]) {
    setScanning(false)
    const taskId = taskTargetRef.current
    taskTargetRef.current = null
    if (pages.length === 0) return
    try {
      const day = new Date().toISOString().slice(0, 10)
      const file = await scanPagesToPdf(pages, `scan-${day}.pdf`)
      if (taskId) await uploadContractTask(taskId, file)
      else await sendFile(file)
    } catch {
      say(copy.errors.generic)
    }
  }

  /** One turn to the chat route. Returns whether the engine took it, or the server wants data first. */
  async function postTurn(message: string, clientTurnId: string, options: { fields?: Record<string, string>; missingId?: string } = {}) {
    try {
      const serviceId = caseIdRef.current ? null : serviceIdRef.current
      serviceIdRef.current = null
      const response = await fetch("/api/horizon/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          locale,
          clientTurnId,
          ...(serviceId ? { serviceId } : {}),
          ...(caseIdRef.current ? { caseId: caseIdRef.current } : {}),
          ...(options.fields ? { fields: options.fields } : {}),
        }),
      })
      const payload = asJson(await response.json().catch(() => null))
      if (response.ok && typeof payload.caseId === "string" && payload.status === "missing_fields") {
        rememberCase(payload.caseId)
        const keys = Array.isArray(payload.fields)
          ? payload.fields.map((field) => asJson(field).key).filter((key): key is string => typeof key === "string")
          : []
        if (options.missingId) dispatch({ type: "patch_missing", id: options.missingId, patch: { keys, busy: false } })
        else add({ id: `missing-${clientTurnId}`, kind: "missing", caseId: payload.caseId, message, clientTurnId, keys, busy: false, done: false })
        return "missing" as const
      }
      const run = asJson(payload.run)
      if (!response.ok || typeof run.id !== "string" || typeof payload.caseId !== "string") {
        // A conversation that is gone is dropped, so the next message opens a fresh one.
        if (payload.code === "CASE_NOT_FOUND") caseIdRef.current = null
        // The message was filed in a case before the engine failed: keep that
        // conversation so "try again" continues it instead of opening a new one.
        else if (typeof payload.caseId === "string") rememberCase(payload.caseId)
        say(errorText(payload.code))
        return "error" as const
      }
      rememberCase(payload.caseId)
      if (payload.messageFiled === false) say(copy.notFiled)
      // A plain question is approved and answered by the server: show the answer, not a task card.
      // Without a stored answer (or for any other status) the card stays, so nothing is lost.
      if (run.status === "completed" && (await refreshRun(run.id))) return "answered" as const
      add({ id: `run-${run.id}`, kind: "run", runId: run.id, caseId: payload.caseId, status: String(run.status ?? "queued"), busy: false })
      return "run" as const
    } catch {
      say(copy.errors.generic)
      return "error" as const
    }
  }

  async function sendText(text: string) {
    const message = text.trim()
    if (!message || sending) return
    setSending(true)
    setDraft("")
    add({ id: nextId(), kind: "user", text: message })
    try {
      const outcome = await postTurn(message, crypto.randomUUID())
      // A letter is explained from the document itself: point at the upload buttons right away
      // (a model answer already does that, so only when the task is still waiting).
      if (outcome === "run" && mentionsLetter(message)) say(copy.letterHint)
    } finally {
      setSending(false)
    }
  }

  /** The answers resend the same turn, so the message and the run stay one and the same. */
  async function answerMissing(item: MissingItem, values: Record<string, string>) {
    dispatch({ type: "patch_missing", id: item.id, patch: { busy: true } })
    const outcome = await postTurn(item.message, item.clientTurnId, { fields: values, missingId: item.id })
    if (outcome === "run" || outcome === "answered") dispatch({ type: "patch_missing", id: item.id, patch: { busy: false, done: true } })
    else if (outcome === "error") dispatch({ type: "patch_missing", id: item.id, patch: { busy: false } })
  }

  /** Checks the run and shows its stored answer. Returns whether an answer is on screen. */
  const refreshRun = useCallback(async (runId: string): Promise<boolean> => {
    let answered = false
    try {
      const response = await fetch(`/api/horizon/agent-runs/${runId}`, { cache: "no-store" })
      if (!response.ok) return false
      const body = asJson(await response.json().catch(() => null))
      const run = asJson(body.run)
      // The answer text comes with the run; the id makes it appear once however often this runs.
      if (Array.isArray(body.answers)) {
        for (const answer of body.answers) {
          const { id, text } = asJson(answer)
          if (typeof id === "string" && typeof text === "string") {
            dispatch({ type: "add", item: { id: `answer-${id}`, kind: "assistant", text } })
            answered = true
          }
        }
      }
      if (typeof run.status === "string") dispatch({ type: "set_run", runId, patch: { status: run.status, busy: false } })
    } catch {
      // The next check tries again; the shown status stays as it was.
    }
    return answered
  }, [])

  async function decide(runId: string, decision: "approve" | "reject") {
    dispatch({ type: "set_run", runId, patch: { busy: true } })
    try {
      const response = await fetch(`/api/horizon/agent-runs/${runId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      })
      const payload = asJson(await response.json().catch(() => null))
      const run = asJson(payload.run)
      if (response.ok && typeof run.status === "string") {
        dispatch({ type: "set_run", runId, patch: { status: run.status, busy: false } })
        // An approval answers in the same request: fetch the stored answer text.
        if (decision === "approve" && run.status === "completed") void refreshRun(runId)
        return
      }
      dispatch({ type: "set_run", runId, patch: { busy: false } })
      // A run that is no longer waiting is refreshed so the buttons disappear.
      if (response.status === 409) void refreshRun(runId)
      else say(errorText(payload.code))
    } catch {
      dispatch({ type: "set_run", runId, patch: { busy: false } })
      say(copy.errors.generic)
    }
  }

  // While the engine may still change a run on its own, keep the status current.
  const activeRuns = state.items.filter((item) => item.kind === "run" && isRunActive(item.status)).map((item) => (item as Extract<ChatItem, { kind: "run" }>).runId)
  const activeKey = activeRuns.join(",")
  useEffect(() => {
    if (!activeKey) return
    const ids = activeKey.split(",")
    const timer = window.setInterval(() => ids.forEach((runId) => void refreshRun(runId)), POLL_MS)
    return () => window.clearInterval(timer)
  }, [activeKey, refreshRun])

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" })
  }, [state.items.length])

  if (scanning) {
    return (
      <DocumentScanner
        copy={{ ...scannerCopy[locale], cameraTitle: copy.camera }}
        persist={false}
        onComplete={(pages) => void sendScan(pages)}
        onClose={() => {
          taskTargetRef.current = null
          setScanning(false)
        }}
      />
    )
  }

  const iconButton = "disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none size-11 min-h-11 shrink-0 cursor-pointer px-0"

  return (
    <div className={cn(styles.stage, "mx-auto flex w-full max-w-2xl flex-col gap-4 px-3 py-4 sm:px-4")}>
      {/* Same Berlin photos as the Control Tower; CSS picks one by the theme class on <html>. */}
      <div className={styles.backdrop} aria-hidden="true">
        <div className={cn(styles.photo, styles.photoNight)}>
          <Image src="/images/control-tower/berlin-night.webp" alt="" fill priority sizes="100vw" className="object-cover" />
        </div>
        <div className={cn(styles.photo, styles.photoDay)}>
          <Image src="/images/control-tower/berlin-day.webp" alt="" fill sizes="100vw" className="object-cover" />
        </div>
        <div className={styles.shade} />
      </div>

      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--text)]">
            {name ? `${t.dashboard.greeting}, ${name}` : t.dashboard.greeting}
          </h1>
          <p className="mt-1 text-sm text-[color:var(--text-muted)]">{copy.welcome}</p>
        </div>
        <ThemeToggle className={cn(styles.themeToggle, "rounded-full")} labels={{ light: copy.themeLight, dark: copy.themeDark }} />
      </header>

      {initialCase ? (
        <Link
          href={localizedPath(`/guide/${initialCase.id}`, locale)}
          className={cn(glassSurface, "inline-flex min-h-11 max-w-full items-center gap-2 self-start rounded-full px-4 text-sm font-medium text-[color:var(--text)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none")}
        >
          <span className="truncate">{copy.caseLabel.replace("{title}", initialCase.title)}</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      ) : null}

      {claimStatus ? (
        <p role="status" className={cn(glassSurface, "rounded-[var(--radius)] px-4 py-3 text-sm text-[color:var(--text)]")}>
          {claimStatus}
        </p>
      ) : null}

      <section role="log" aria-label={copy.logLabel} aria-live="polite" className="flex flex-col gap-3">
        {callbackNotice ? <EmailCallbackCard notice={callbackNotice} email={connection.email} connectHref={connectHref} /> : null}
        {state.items.map((item) => (
          <ChatBubble
            key={item.id}
            item={item}
            gmailConnected={connection.connected}
            emailConnection={connection}
            connectHref={connectHref}
            onDecide={decide}
            onRefresh={refreshRun}
            onAnswer={answerMissing}
            getCaseId={() => caseIdRef.current}
            onCaseId={rememberCase}
            costProfile={costProfile}
            savedContract={savedContract}
            onContractSaved={setSavedContract}
            onDocumentReroute={(id, kind) => void rerouteDocument(id, kind)}
            onDocumentFile={(file) => void sendFile(file)}
            onContractFile={(taskId, file) => void uploadContractTask(taskId, file)}
            onTaskScan={(taskId) => {
              taskTargetRef.current = taskId
              setScanning(true)
            }}
            onTaskAcknowledge={(taskId) => dispatch({ type: "patch_task", id: taskId, patch: { holderAcknowledged: true } })}
          />
        ))}
        {sending ? (
          <p role="status" className={cn(glassSurface, "max-w-[90%] self-start rounded-[var(--radius)] rounded-bl-md px-4 py-3 text-sm text-[color:var(--text-muted)]")}>
            {copy.thinking}
          </p>
        ) : null}
        <div ref={endRef} />
      </section>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          void sendText(draft)
        }}
        className={cn(glassSurface, styles.panel, "sticky bottom-3 z-10 flex flex-col gap-2 rounded-[var(--radius)] p-3")}
      >
        {state.items.length === 0 ? (
          <div className="flex flex-wrap gap-2">
            <FilePickButton
              accept={ACCEPT}
              disabled={busy}
              label={copy.chips.letter}
              onFile={(file) => void sendFile(file)}
              className={pillClassName("glass", "min-h-11 cursor-pointer text-sm disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none")}
            >
              <FileText className="size-4" aria-hidden="true" />
              {copy.chips.letter}
            </FilePickButton>
            {(["deadline", "contract"] as const).map((key) => (
              <PillButton key={key} variant="glass" disabled={busy} onClick={() => void sendText(copy.chipPrompts[key])}>
                {copy.chips[key]}
              </PillButton>
            ))}
          </div>
        ) : null}
        <div className="flex items-end gap-2">
          <FilePickButton
            accept={CAMERA_ACCEPT}
            capture
            disabled={busy}
            label={copy.camera}
            // The live scanner (edge detection, straightening) where the browser has a
            // camera API; otherwise the phone's own camera through the input.
            beforeOpen={() => {
              if (cameraSupport() !== null) return true
              setScanning(true)
              return false
            }}
            onFile={(file) => void sendFile(file)}
            className={pillClassName("accent", iconButton)}
          >
            <Camera className="size-5" aria-hidden="true" />
            <span className="sr-only">{copy.camera}</span>
          </FilePickButton>
          <FilePickButton accept={ACCEPT} disabled={busy} label={copy.attach} onFile={(file) => void sendFile(file)} className={pillClassName("glass", iconButton)}>
            <Paperclip className="size-5" aria-hidden="true" />
            <span className="sr-only">{copy.attach}</span>
          </FilePickButton>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void sendText(draft)
              }
            }}
            aria-label={copy.inputLabel}
            placeholder={copy.placeholder}
            maxLength={CHAT_MESSAGE_MAX}
            rows={2}
            className="min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-white/60 bg-white/70 px-3 py-2 text-sm text-[color:var(--text)] placeholder:text-[color:var(--text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"
          />
          <PillButton type="submit" variant="accent" icon={SendHorizontal} disabled={busy || !draft.trim()} className="shrink-0 px-4" aria-label={copy.send}>
            <span className="max-sm:sr-only">{copy.send}</span>
          </PillButton>
        </div>
      </form>

      <RecentStrip cases={recentCases} letters={recentLetters} />
    </div>
  )
}

/**
 * A real button that opens the file picker. The input is hidden and only ever opened through
 * the button, so a plain click (or a tap, a screen reader, a test driver) always reaches the
 * control and the keyboard focuses a button with a name instead of an invisible input.
 */
function FilePickButton({
  accept,
  capture = false,
  disabled,
  label,
  className,
  beforeOpen,
  onFile,
  children,
}: {
  accept: string
  capture?: boolean
  disabled: boolean
  label: string
  className: string
  /** Return false to handle the click elsewhere (e.g. the live scanner). */
  beforeOpen?: () => boolean
  onFile: (file: File) => void
  children: React.ReactNode
}) {
  const input = useRef<HTMLInputElement | null>(null)
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled}
        aria-label={label}
        title={label}
        onClick={() => {
          if (beforeOpen && !beforeOpen()) return
          input.current?.click()
        }}
      >
        {children}
      </button>
      <input
        ref={input}
        className="sr-only"
        type="file"
        accept={accept}
        {...(capture ? { capture: "environment" as const } : {})}
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) onFile(file)
        }}
      />
    </>
  )
}

function ChatBubble({
  item,
  gmailConnected,
  emailConnection,
  connectHref,
  onDecide,
  onRefresh,
  onAnswer,
  getCaseId,
  onCaseId,
  costProfile,
  savedContract,
  onContractSaved,
  onDocumentReroute,
  onDocumentFile,
  onContractFile,
  onTaskScan,
  onTaskAcknowledge,
}: {
  item: ChatItem
  gmailConnected: boolean
  emailConnection: ChatEmailConnection
  connectHref: string
  onDecide: (runId: string, decision: "approve" | "reject") => void
  onRefresh: (runId: string) => void
  onAnswer: (item: MissingItem, values: Record<string, string>) => void
  getCaseId: () => string | null
  onCaseId: (caseId: string) => void
  costProfile: CostProfilePrefill | null
  savedContract: EditableContractFields | null
  onContractSaved: (fields: EditableContractFields) => void
  onDocumentReroute: (id: string, kind: DocumentKind) => void
  onDocumentFile: (file: File) => void
  onContractFile: (taskId: string, file: File) => void
  onTaskScan: (taskId: string) => void
  onTaskAcknowledge: (taskId: string) => void
}) {
  const { locale, t } = useLanguage()
  const copy = t.chat

  if (item.kind === "user") {
    return (
      <p className="max-w-[85%] self-end rounded-[var(--radius)] rounded-br-md bg-[var(--accent)] px-4 py-3 text-sm whitespace-pre-wrap text-white">
        {item.text}
      </p>
    )
  }

  if (item.kind === "assistant") {
    return (
      <p className={cn(glassSurface, "max-w-[90%] self-start rounded-[var(--radius)] rounded-bl-md px-4 py-3 text-sm whitespace-pre-wrap text-[color:var(--text)]")}>
        {item.text}
      </p>
    )
  }

  if (item.kind === "task") {
    return (
      <TaskCard
        item={item}
        emailConnection={emailConnection}
        connectHref={connectHref}
        getCaseId={getCaseId}
        onCaseId={onCaseId}
        costProfile={costProfile}
        savedContract={savedContract}
        onContractSaved={onContractSaved}
        onDocumentFile={onDocumentFile}
        onFile={onContractFile}
        onScan={onTaskScan}
        onAcknowledge={onTaskAcknowledge}
      />
    )
  }

  if (item.kind === "document") {
    return (
      <DocumentCard
        item={item}
        gmailConnected={gmailConnected}
        connectHref={connectHref}
        getCaseId={getCaseId}
        onContractSaved={onContractSaved}
        onReroute={onDocumentReroute}
      />
    )
  }

  if (item.kind === "letter") {
    const explainer = t.letterExplainer
    const label = copy.letter.fileLabel.replace("{name}", item.filename)
    return (
      <div className="flex flex-col gap-2">
        <p className="max-w-[85%] self-end rounded-[var(--radius)] rounded-br-md bg-[var(--accent)] px-4 py-3 text-sm break-all text-white">{label}</p>
        {item.phase === "uploading" || item.phase === "reading" ? (
          <p className={cn(glassSurface, "max-w-[90%] self-start rounded-[var(--radius)] rounded-bl-md px-4 py-3 text-sm text-[color:var(--text)]")}>
            {item.phase === "uploading" ? copy.letter.uploading : copy.letter.reading}
          </p>
        ) : null}
        {item.phase === "failed" ? (
          <p role="alert" className={cn(glassSurface, "max-w-[90%] self-start rounded-[var(--radius)] rounded-bl-md px-4 py-3 text-sm text-[color:var(--text)]")}>
            {item.failure === "upload"
              ? t.letterInbox.errors[(item.uploadCode ?? "") as keyof typeof t.letterInbox.errors] ?? t.letterInbox.errors.generic
              : item.failure === "no_text" ? explainer.noText
                : item.failure === "too_many_pages" ? explainer.tooManyPages
                  : item.failure === "rate_limited" ? explainer.rateLimited
                    : explainer.unavailable}
          </p>
        ) : null}
        {item.phase === "ready" && item.result && item.documentId ? <LetterAnswer result={item.result} documentId={item.documentId} gmailConnected={gmailConnected} suggestedRecipient={item.suggestedRecipient ?? null} /> : null}
      </div>
    )
  }

  if (item.kind === "missing") return <MissingFields item={item} onAnswer={onAnswer} />

  const status = item.status as keyof typeof copy.run.status
  const waiting = item.status === "awaiting_approval" || item.status === "paused"
  return (
    <GlassCard hover={false} className="max-w-[90%] space-y-3 self-start rounded-bl-md p-4">
      <p className="text-sm text-[color:var(--text)]">{copy.run.created}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={item.status === "completed" ? "positive" : item.status === "failed" || item.status === "dead_letter" ? "negative" : "accent"}>
          {copy.run.status[status] ?? item.status}
        </Badge>
        {isRunActive(item.status) ? (
          <button
            type="button"
            onClick={() => onRefresh(item.runId)}
            className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[color:var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {copy.run.refresh}
          </button>
        ) : null}
      </div>
      {waiting ? (
        <>
          <p className="text-xs text-[color:var(--text-muted)]">{copy.run.approveHint}</p>
          <div className="flex flex-wrap gap-2">
            <PillButton variant="accent" icon={Check} disabled={item.busy} onClick={() => onDecide(item.runId, "approve")}>{copy.run.approve}</PillButton>
            <PillButton variant="glass" icon={X} disabled={item.busy} onClick={() => onDecide(item.runId, "reject")}>{copy.run.reject}</PillButton>
          </div>
        </>
      ) : null}
      {item.status === "failed" || item.status === "dead_letter" ? (
        <p role="alert" className="text-xs text-[color:var(--text-muted)]">{copy.run.failedHint}</p>
      ) : null}
      {item.status === "completed" ? (
        <>
          <p className="text-xs text-[color:var(--text-muted)]">{copy.run.doneHint}</p>
          <PillButton variant="glass" href={localizedPath(`/guide/${item.caseId}`, locale)} icon={ArrowRight}>{copy.run.openCase}</PillButton>
        </>
      ) : null}
    </GlassCard>
  )
}

/** The onboarding first task: asks for its data, runs the existing upload/scanner and shows what was found. */
function TaskCard({
  item,
  emailConnection,
  connectHref,
  getCaseId,
  onCaseId,
  costProfile,
  savedContract,
  onContractSaved,
  onDocumentFile,
  onFile,
  onScan,
  onAcknowledge,
}: {
  item: TaskItem
  emailConnection: ChatEmailConnection
  connectHref: string
  getCaseId: () => string | null
  onCaseId: (caseId: string) => void
  costProfile: CostProfilePrefill | null
  savedContract: EditableContractFields | null
  onContractSaved: (fields: EditableContractFields) => void
  onDocumentFile: (file: File) => void
  onFile: (taskId: string, file: File) => void
  onScan: (taskId: string) => void
  onAcknowledge: (taskId: string) => void
}) {
  const { locale, t } = useLanguage()
  const ui = firstTaskUiCopy[locale]
  const copy = t.chat
  if (item.serviceId === "email-generator") {
    return <EmailGeneratorTask item={item} getCaseId={getCaseId} onCaseId={onCaseId} />
  }
  if (item.serviceId === "email") {
    return <EmailConnectTask item={item} connection={emailConnection} connectHref={connectHref} />
  }
  if (item.serviceId === "documents") {
    return <DocumentsTaskCard item={item} onFile={onDocumentFile} />
  }
  if (item.serviceId === "kosten-senken") {
    return <CostReductionCard profile={costProfile} savedContract={savedContract} onCaseId={onCaseId} />
  }
  const isContract = item.uploadKind === "contract"
  const busy = item.phase === "uploading" || item.phase === "reading"

  return (
    <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">{ui.taskEyebrow}</p>
      <p className="text-sm font-medium text-[color:var(--text)]">{item.initialMessage}</p>
      <div>
        <p className="text-xs font-semibold text-[color:var(--text-muted)]">{ui.neededLabel}</p>
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {item.neededData.map((entry) => (
            <li key={entry} className="rounded-full border border-white/60 bg-white/50 px-2.5 py-1 text-xs text-[color:var(--text)]">
              {entry}
            </li>
          ))}
        </ul>
      </div>
      {isContract ? (
        <>
          {item.phase === "prompt" || item.phase === "failed" ? (
            <div className="flex flex-wrap gap-2">
              <FilePickButton
                accept={CAMERA_ACCEPT}
                capture
                disabled={busy}
                label={ui.camera}
                beforeOpen={() => {
                  if (cameraSupport() !== null) return true
                  onScan(item.id)
                  return false
                }}
                onFile={(file) => onFile(item.id, file)}
                className={pillClassName("accent", "min-h-11 cursor-pointer text-sm disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none")}
              >
                <Camera className="size-4" aria-hidden="true" />
                {ui.camera}
              </FilePickButton>
              <FilePickButton
                accept={ACCEPT}
                disabled={busy}
                label={ui.upload}
                onFile={(file) => onFile(item.id, file)}
                className={pillClassName("glass", "min-h-11 cursor-pointer text-sm disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none")}
              >
                <FileText className="size-4" aria-hidden="true" />
                {ui.upload}
              </FilePickButton>
            </div>
          ) : null}
          {item.phase === "uploading" || item.phase === "reading" ? (
            <p role="status" className={cn(glassSurface, "rounded-[var(--radius)] px-3 py-2 text-sm text-[color:var(--text-muted)]")}>
              {item.phase === "reading" ? ui.analysing : copy.letter.uploading}
            </p>
          ) : null}
          {item.phase === "failed" ? (
            <p role="alert" className="text-sm text-destructive">{ui.uploadFailed}</p>
          ) : null}
          {item.phase === "ready" && item.fields ? (
            <ContractWorkflowCard
              key={item.documentId ?? item.id}
              documentId={item.documentId}
              filename={item.filename}
              fields={item.fields}
              holderName={item.holderName}
              holderDiffers={item.holderDiffers}
              acknowledged={item.holderAcknowledged}
              onAcknowledge={() => onAcknowledge(item.id)}
              getCaseId={getCaseId}
              gmailConnected={emailConnection.connected}
              connectHref={connectHref}
              onContractSaved={onContractSaved}
            />
          ) : null}
        </>
      ) : null}
    </GlassCard>
  )
}

/** The documents first task: one upload/scan button routed through the shared document router. */
function DocumentsTaskCard({ item, onFile }: { item: TaskItem; onFile: (file: File) => void }) {
  const { locale, t } = useLanguage()
  const ui = firstTaskUiCopy[locale]
  const copy = t.chat.documentRouter
  return (
    <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">{ui.taskEyebrow}</p>
      <p className="text-sm font-medium text-[color:var(--text)]">{item.initialMessage}</p>
      <div>
        <p className="text-xs font-semibold text-[color:var(--text-muted)]">{ui.neededLabel}</p>
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {item.neededData.map((entry) => (
            <li key={entry} className="rounded-full border border-white/60 bg-white/50 px-2.5 py-1 text-xs text-[color:var(--text)]">
              {entry}
            </li>
          ))}
        </ul>
      </div>
      <FilePickButton
        accept={ACCEPT}
        disabled={false}
        label={copy.upload}
        onFile={onFile}
        className={pillClassName("accent", "min-h-11 cursor-pointer text-sm focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none")}
      >
        <FileText className="size-4" aria-hidden="true" />
        {copy.upload}
      </FilePickButton>
    </GlassCard>
  )
}

/** One uploaded document, its detected kind, and the matching existing handler result. */
function DocumentCard({
  item,
  gmailConnected,
  connectHref,
  getCaseId,
  onContractSaved,
  onReroute,
}: {
  item: DocumentItem
  gmailConnected: boolean
  connectHref: string
  getCaseId: () => string | null
  onContractSaved: (fields: EditableContractFields) => void
  onReroute: (id: string, kind: DocumentKind) => void
}) {
  const { t } = useLanguage()
  const copy = t.chat.documentRouter
  const [pickerOpen, setPickerOpen] = useState(false)
  const [holderAcknowledged, setHolderAcknowledged] = useState(false)
  const busy = item.phase === "uploading" || item.phase === "reading"
  const label = t.chat.letter.fileLabel.replace("{name}", item.filename)
  const uploadError = t.letterInbox.errors[(item.uploadCode ?? "") as keyof typeof t.letterInbox.errors] ?? t.letterInbox.errors.generic
  const failureText = item.failure === "upload"
    ? uploadError
    : item.failure === "no_text"
      ? t.letterExplainer.noText
      : item.failure === "too_many_pages"
        ? t.letterExplainer.tooManyPages
        : item.failure === "rate_limited"
          ? t.letterExplainer.rateLimited
          : item.failure === "SCHUFA_OCR_REQUIRED"
            ? copy.schufaOcrRequired
            : copy.error

  return (
    <div className="flex flex-col gap-2">
      <p className="max-w-[85%] self-end rounded-[var(--radius)] rounded-br-md bg-[var(--accent)] px-4 py-3 text-sm break-all text-white">{label}</p>
      {busy ? (
        <p role="status" className={cn(glassSurface, "max-w-[90%] self-start rounded-[var(--radius)] rounded-bl-md px-4 py-3 text-sm text-[color:var(--text-muted)]")}>
          {item.phase === "uploading" ? t.chat.letter.uploading : copy.reading}
        </p>
      ) : null}
      {item.phase === "failed" ? (
        <p role="alert" className={cn(glassSurface, "max-w-[90%] self-start rounded-[var(--radius)] rounded-bl-md px-4 py-3 text-sm text-[color:var(--text)]")}>
          {failureText}
        </p>
      ) : null}
      {item.phase === "ready" && item.documentKind && item.result ? (
        <>
          <div className="flex flex-wrap items-center gap-2 self-start">
            <Badge>{copy.kinds[item.documentKind]}</Badge>
            <PillButton variant="glass" onClick={() => setPickerOpen((value) => !value)}>{copy.notThis}</PillButton>
          </div>
          {pickerOpen ? (
            <div className="flex flex-wrap items-center gap-2 self-start">
              <span className="text-xs text-[color:var(--text-muted)]">{copy.pickKind}</span>
              {DOCUMENT_KINDS.map((kind) => (
                <PillButton
                  key={kind}
                  variant={kind === item.documentKind ? "accent" : "glass"}
                  onClick={() => {
                    setPickerOpen(false)
                    onReroute(item.id, kind)
                  }}
                >
                  {copy.kinds[kind]}
                </PillButton>
              ))}
            </div>
          ) : null}
          {item.result.type === "letter" && item.documentId ? (
            <LetterAnswer
              result={item.result.explanation}
              documentId={item.documentId}
              gmailConnected={gmailConnected}
              suggestedRecipient={item.result.suggestedRecipient}
            />
          ) : item.result.type === "contract" ? (
            <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
              <ContractWorkflowCard
                key={item.documentId ?? item.id}
                documentId={item.documentId}
                filename={item.filename}
                fields={item.result.fields}
                holderName={item.result.holderName}
                holderDiffers={item.result.holderDiffers}
                acknowledged={holderAcknowledged}
                onAcknowledge={() => setHolderAcknowledged(true)}
                getCaseId={getCaseId}
                gmailConnected={gmailConnected}
                connectHref={connectHref}
                onContractSaved={onContractSaved}
              />
            </GlassCard>
          ) : item.result.type === "schufa" ? (
            <SchufaPlanCard plan={item.result.plan} />
          ) : null}
        </>
      ) : null}
    </div>
  )
}

function SchufaPlanCard({ plan }: { plan: SchufaPlan }) {
  const { locale, t } = useLanguage()
  const copy = t.chat.documentRouter
  const counts = plan.entries.reduce<Partial<Record<SchufaCategory, number>>>((acc, entry) => {
    acc[entry.category] = (acc[entry.category] ?? 0) + 1
    return acc
  }, {})
  return (
    <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
      <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.schufaPlanTitle}</h3>
      {plan.empty ? (
        <p className="text-sm text-[color:var(--text-muted)]">{copy.schufaPlanEmpty}</p>
      ) : (
        <>
          <div>
            <p className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.schufaFound}</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {(Object.keys(counts) as SchufaCategory[]).map((category) => (
                <li key={category} className="rounded-full border border-white/60 bg-white/50 px-2.5 py-1 text-xs text-[color:var(--text)]">
                  {SCHUFA_CATEGORY_LABEL[category][locale]} · {counts[category]}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.schufaActions}</p>
            <ol className="mt-1 space-y-2">
              {plan.actions.map((action, index) => (
                <li key={action.id} className="rounded-2xl border border-white/60 bg-white/50 p-3">
                  <p className="text-sm font-semibold text-[color:var(--text)]">{index + 1}. {action.title[locale]}</p>
                  <p className="mt-1 text-sm text-[color:var(--text)]">{action.detail[locale]}</p>
                  {action.horizon ? (
                    <p className="mt-1 text-xs text-[color:var(--text-muted)]">{copy.schufaHorizon}: {action.horizon[locale]}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
      {plan.notes.length ? (
        <div>
          <p className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.schufaNotes}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-[color:var(--text)]">
            {plan.notes.map((note, index) => <li key={index}>{note[locale]}</li>)}
          </ul>
        </div>
      ) : null}
      <p className="text-xs text-[color:var(--text-muted)]">{plan.disclaimer}</p>
    </GlassCard>
  )
}

type EmailCallbackNotice = { kind: "success" } | { kind: "error"; error: string | null }

function emailCallbackNotice(callback: ChatEmailCallback | null | undefined): EmailCallbackNotice | null {
  if (!callback) return null
  if (callback.error) return { kind: "error", error: callback.error }
  if (callback.status === "google_connected" || callback.status === "connected") return { kind: "success" }
  return null
}

/** The email onboarding first task: connect Gmail in place, then return to this conversation. */
function EmailConnectTask({
  item,
  connection,
  connectHref,
}: {
  item: TaskItem
  connection: ChatEmailConnection
  connectHref: string
}) {
  const { locale, t } = useLanguage()
  const router = useRouter()
  const ui = firstTaskUiCopy[locale]
  const copy = t.chat
  const link = emailConnectionCopy[locale]
  const [connected, setConnected] = useState(connection.connected && Boolean(connection.email))
  const [email, setEmail] = useState<string | null>(connection.email)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")

  useEffect(() => {
    setConnected(connection.connected && Boolean(connection.email))
    setEmail(connection.email)
  }, [connection.connected, connection.email])

  async function disconnect() {
    setBusy(true)
    setNotice("")
    try {
      const response = await fetch("/api/integrations/google/disconnect", { method: "DELETE" })
      if (!response.ok) throw new Error("disconnect_failed")
      setConnected(false)
      setEmail(null)
      setConfirmDisconnect(false)
      setNotice(link.disconnected)
      router.refresh()
    } catch {
      setNotice(copy.emailConnect.disconnectFailed)
    } finally {
      setBusy(false)
    }
  }

  const unavailable = !connection.available || connection.unavailableReason === "oauth_not_configured"

  return (
    <div className="flex max-w-[95%] flex-col gap-3 self-start">
      <GlassCard hover={false} className="space-y-3 rounded-bl-md p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">{ui.taskEyebrow}</p>
        <p className="text-sm font-medium text-[color:var(--text)]">{item.initialMessage}</p>
        <div>
          <p className="text-xs font-semibold text-[color:var(--text-muted)]">{ui.neededLabel}</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {item.neededData.map((entry) => (
              <li key={entry} className="rounded-full border border-white/60 bg-white/50 px-2.5 py-1 text-xs text-[color:var(--text)]">
                {entry}
              </li>
            ))}
          </ul>
        </div>
        {connected && email ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="positive">{link.connectedAs}</Badge>
              <span className="break-all text-sm font-medium text-[color:var(--text)]">{email}</span>
            </div>
            <p className="text-xs text-[color:var(--text-muted)]">{link.connectedNote}</p>
            {connection.reconnectRequired ? <p role="alert" className="text-sm text-destructive">{link.reconnectRequired}</p> : null}
            <div className="flex flex-wrap gap-2">
              {connection.available ? (
                <a href={connectHref} className={pillClassName("glass")}>{link.reconnect}</a>
              ) : null}
              <PillButton variant="glass" disabled={busy} onClick={() => setConfirmDisconnect((value) => !value)}>
                {copy.emailConnect.disconnect}
              </PillButton>
            </div>
            {confirmDisconnect ? (
              <div role="group" aria-label={link.disconnectQuestion} className="space-y-2 rounded-2xl border border-white/60 bg-white/50 p-3">
                <p className="text-sm text-[color:var(--text-muted)]">{link.disconnectQuestion}</p>
                <div className="flex flex-wrap gap-2">
                  <PillButton variant="accent" disabled={busy} onClick={() => void disconnect()}>{link.confirmDisconnect}</PillButton>
                  <PillButton variant="glass" disabled={busy} onClick={() => setConfirmDisconnect(false)}>{link.cancelDisconnect}</PillButton>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2">
            {connection.reconnectRequired ? <p role="alert" className="text-sm text-destructive">{link.reconnectRequired}</p> : null}
            {connection.unavailableReason === "connection_lookup_failed" ? (
              <p role="status" className="text-sm text-[color:var(--text-muted)]">{link.connectionUnavailable}</p>
            ) : null}
            {unavailable ? (
              <p role="status" className="text-sm text-[color:var(--text-muted)]">{link.notConfiguredNotice}</p>
            ) : (
              <a href={connectHref} className={pillClassName("accent")}>
                {connection.reconnectRequired ? link.reconnect : link.connect}
              </a>
            )}
          </div>
        )}
        {notice ? <p role="status" className="text-sm text-[color:var(--text-muted)]">{notice}</p> : null}
      </GlassCard>
    </div>
  )
}

/** The short result card shown after the Google OAuth callback returns to the chat. */
function EmailCallbackCard({
  notice,
  email,
  connectHref,
}: {
  notice: EmailCallbackNotice
  email: string | null
  connectHref: string
}) {
  const { locale, t } = useLanguage()
  const copy = t.chat
  const link = emailConnectionCopy[locale]

  if (notice.kind === "success") {
    return (
      <GlassCard hover={false} className="max-w-[95%] space-y-2 self-start rounded-bl-md p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="positive">{copy.emailConnect.connectedTitle}</Badge>
        </div>
        {email ? (
          <p className="text-sm text-[color:var(--text)]">
            {link.connectedAs}: <span className="font-semibold break-all">{email}</span>
          </p>
        ) : null}
        <p className="text-sm text-[color:var(--text-muted)]">{copy.emailConnect.successNote}</p>
      </GlassCard>
    )
  }

  const errorMessage = notice.error === "access_denied"
    ? link.authorizationDeclined
    : notice.error === "reconnect_required"
      ? link.reconnectRequired
      : link.connectionFailed

  return (
    <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="negative">{copy.emailConnect.errorTitle}</Badge>
      </div>
      <p role="alert" className="text-sm text-[color:var(--text)]">{errorMessage}</p>
      <a href={connectHref} className={pillClassName("accent")}>{copy.emailConnect.retry}</a>
    </GlassCard>
  )
}

/** The email-generator first task: recipient + description, using the existing generator API. */
function EmailGeneratorTask({
  item,
  getCaseId,
  onCaseId,
}: {
  item: TaskItem
  getCaseId: () => string | null
  onCaseId: (caseId: string) => void
}) {
  const { locale, t } = useLanguage()
  const ui = firstTaskUiCopy[locale]
  const copy = t.chat
  const eg = copy.emailGenerator
  const [recipient, setRecipient] = useState<Recipient>("Finanzamt")
  const [description, setDescription] = useState("")
  const [output, setOutput] = useState<null | { loading: true } | LetterResult>(null)
  const [copied, setCopied] = useState(false)

  const loading = output !== null && "loading" in output
  const result = output && !("loading" in output) && !("error" in output) ? output : null
  const errorCode = output && !("loading" in output) && "error" in output ? output.code : undefined
  const errorMessage = errorCode === "AUTHENTICATION_REQUIRED"
    ? copy.errors.AUTHENTICATION_REQUIRED
    : errorCode === "RATE_LIMITED"
      ? copy.errors.RATE_LIMITED
      : eg.error

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = description.trim()
    if (!trimmed || loading) return
    setOutput({ loading: true })
    setCopied(false)
    try {
      const letter = await requestLetter({ description: trimmed, recipient, locale, caseId: getCaseId() })
      setOutput(letter)
      if (!("error" in letter) && letter.caseId) onCaseId(letter.caseId)
    } catch {
      setOutput({ error: true })
    }
  }

  const copyGerman = async () => {
    if (!result?.german) return
    try {
      await navigator.clipboard.writeText(result.german)
      setCopied(true)
    } catch {
      // Clipboard access can be refused; the text stays selectable on screen.
    }
  }

  const downloadGerman = () => {
    if (!result?.german) return
    const blob = new Blob([result.german], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "brief.txt"
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex max-w-[95%] flex-col gap-3 self-start">
      <GlassCard hover={false} className="space-y-3 rounded-bl-md p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">{ui.taskEyebrow}</p>
        <p className="text-sm font-medium text-[color:var(--text)]">{item.initialMessage}</p>
        <div>
          <p className="text-xs font-semibold text-[color:var(--text-muted)]">{ui.neededLabel}</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {item.neededData.map((entry) => (
              <li key={entry} className="rounded-full border border-white/60 bg-white/50 px-2.5 py-1 text-xs text-[color:var(--text)]">
                {entry}
              </li>
            ))}
          </ul>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[color:var(--text-muted)]">{eg.recipientLabel}</p>
            <div className="flex flex-wrap gap-2">
              {EMAIL_RECIPIENTS.map((value) => (
                <PillButton
                  key={value}
                  type="button"
                  variant={recipient === value ? "accent" : "glass"}
                  aria-pressed={recipient === value}
                  disabled={loading}
                  onClick={() => setRecipient(value)}
                  className="min-h-10 px-3 text-xs sm:text-sm"
                >
                  {value}
                </PillButton>
              ))}
            </div>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[color:var(--text-muted)]">{eg.descriptionLabel}</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
              rows={4}
              maxLength={4000}
              disabled={loading}
              placeholder={eg.descriptionPlaceholder}
              className="min-h-28 w-full resize-none rounded-2xl border border-white/60 bg-white/70 px-3 py-2 text-sm text-[color:var(--text)] placeholder:text-[color:var(--text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"
            />
          </label>
          {loading ? (
            <p role="status" className="text-sm text-[color:var(--text-muted)]">{eg.generating}</p>
          ) : null}
          {output && !loading && "error" in output ? (
            <p role="alert" className="text-sm text-destructive">{errorMessage}</p>
          ) : null}
          <PillButton type="submit" variant="accent" disabled={loading || !description.trim()}>{eg.generate}</PillButton>
        </form>
      </GlassCard>
      {result ? (
        <GlassCard hover={false} className="space-y-3 rounded-bl-md p-4">
          <div>
            <h3 className="text-sm font-semibold text-[color:var(--text)]">{eg.germanVersion}</h3>
            <pre lang="de" className="mt-1 max-h-72 overflow-auto rounded-2xl border border-white/60 bg-white/50 px-3 py-2 font-sans text-sm whitespace-pre-wrap text-[color:var(--text)]">{result.german}</pre>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[color:var(--text)]">{eg.bulgarianVersion}</h3>
            <pre lang="bg" className="mt-1 max-h-72 overflow-auto rounded-2xl border border-white/60 bg-white/50 px-3 py-2 font-sans text-sm whitespace-pre-wrap text-[color:var(--text)]">{result.bulgarian}</pre>
          </div>
          <div className="flex flex-wrap gap-2">
            <PillButton variant="glass" onClick={() => void copyGerman()}>{copied ? eg.copied : eg.copy}</PillButton>
            <PillButton variant="glass" onClick={downloadGerman}>{eg.downloadTxt}</PillButton>
          </div>
        </GlassCard>
      ) : null}
    </div>
  )
}

/**
 * The question for data a case strictly needs. It appears in the conversation, one
 * field per missing key, and the answer resends the same turn.
 */
function MissingFields({
  item,
  onAnswer,
}: {
  item: MissingItem
  onAnswer: (item: MissingItem, values: Record<string, string>) => void
}) {
  const { t } = useLanguage()
  const copy = t.chat
  const [values, setValues] = useState<Record<string, string>>({})
  const labelFor = (key: string) => (key in copy.fields ? copy.fields[key as keyof typeof copy.fields] : copy.fields.generic)

  if (item.done) {
    return <p className={cn(glassSurface, "max-w-[90%] self-start rounded-[var(--radius)] rounded-bl-md px-4 py-3 text-sm text-[color:var(--text)]")}>{copy.missing.answered}</p>
  }

  const ready = item.keys.length > 0 && item.keys.every((key) => (values[key] ?? "").trim().length > 0)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready && !item.busy) onAnswer(item, Object.fromEntries(item.keys.map((key) => [key, (values[key] ?? "").trim()])))
      }}
      className={cn(glassSurface, "max-w-[95%] space-y-3 self-start rounded-[var(--radius)] rounded-bl-md p-4")}
    >
      <p className="text-sm font-semibold text-[color:var(--text)]">{copy.missing.title}</p>
      {item.keys.map((key) => (
        <label key={key} className="block space-y-1">
          <span className="text-xs text-[color:var(--text-muted)]">{labelFor(key)}</span>
          <input
            value={values[key] ?? ""}
            onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
            maxLength={200}
            disabled={item.busy}
            className="min-h-11 w-full rounded-2xl border border-white/60 bg-white/70 px-3 text-sm text-[color:var(--text)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"
          />
        </label>
      ))}
      <PillButton type="submit" variant="accent" icon={ArrowRight} disabled={!ready || item.busy}>{copy.missing.submit}</PillButton>
    </form>
  )
}

/** What the letter means and the first three steps; the full answer is one tap away. */
function LetterAnswer({ result, documentId, gmailConnected, suggestedRecipient }: { result: StoredLetterExplanation; documentId: string; gmailConnected: boolean; suggestedRecipient: string | null }) {
  const { locale, t } = useLanguage()
  const copy = t.letterExplainer
  const e = result.explanation
  const days = e.deadline ? daysUntil(e.deadline, new Date()) : null
  const urgency = resolveUrgency(e.urgency, days)
  const steps = chatSteps(e.nextSteps, 6)
  const [copied, setCopied] = useState(false)
  const copyDraft = async () => {
    if (!e.replyDraftDe) return
    try {
      await navigator.clipboard.writeText(e.replyDraftDe)
      setCopied(true)
    } catch {
      // Clipboard access can be refused; the text stays selectable on screen.
    }
  }
  const dateFormat = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })
  const daysText = days === null ? null
    : days < 0 ? copy.deadline.overdue.replace("{days}", String(-days))
      : days === 0 ? copy.deadline.today
        : copy.deadline.daysLeft.replace("{days}", String(days))

  return (
    <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={urgencyTone[urgency]}>{copy.urgency[urgency]}</Badge>
        <span className="text-xs tabular-nums text-[color:var(--text-muted)]">
          {e.deadline
            ? `${copy.deadline.label.replace("{date}", dateFormat.format(new Date(`${e.deadline}T00:00:00Z`)))}${daysText ? ` · ${daysText}` : ""}`
            : copy.deadline.none}
        </span>
      </div>
      <div>
        <h2 className="text-sm font-semibold text-[color:var(--text)]">{e.subject || copy.eyebrow}</h2>
        <p className="text-xs text-[color:var(--text-muted)]">{[copy.senderTypes[e.senderType], e.senderName].filter(Boolean).join(" · ")}</p>
      </div>
      <p className="text-sm text-[color:var(--text)]">{e.meaning}</p>
      {e.legalBasis ? (
        <p className="text-sm text-[color:var(--text)]">
          <span className="font-semibold">{copy.legalBasis}: </span>
          {e.legalBasis}
        </p>
      ) : null}
      {e.options?.length ? (
        <div>
          <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.options}</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-[color:var(--text)]">
            {e.options.map((option) => <li key={option}>{option}</li>)}
          </ul>
        </div>
      ) : null}
      {steps.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.steps}</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-[color:var(--text)]">
            {steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </div>
      ) : null}
      {e.replyDraftDe ? (
        <details className="rounded-2xl border border-white/60 bg-white/50 px-3 py-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[color:var(--text)]">{copy.reply.heading}</summary>
          <pre lang="de" className="max-h-72 overflow-auto font-sans text-sm whitespace-pre-wrap text-[color:var(--text)]">{e.replyDraftDe}</pre>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <PillButton variant="glass" onClick={() => void copyDraft()}>{copied ? copy.reply.copied : copy.reply.copy}</PillButton>
            <span className="text-xs text-[color:var(--text-muted)]">{copy.reply.hint}</span>
          </div>
          <div className="pt-2">
            <ReplyDraftSend
              documentId={documentId}
              explanation={e}
              suggestedRecipient={suggestedRecipient}
              gmailConnected={gmailConnected}
            />
          </div>
        </details>
      ) : null}
      {e.confidence < 0.6 ? <p role="status" className="text-xs text-[color:var(--text-muted)]">{copy.lowConfidence}</p> : null}
      <PillButton variant="glass" icon={ArrowRight} href={`${localizedPath("/dashboard", locale)}?view=brief&doc=${documentId}`}>{t.chat.letter.details}</PillButton>
      <p className="text-xs text-[color:var(--text-muted)]">{copy.disclaimer}</p>
    </GlassCard>
  )
}

/** Open cases and recent letters, plus "Mehr": nothing the old home offered is lost. */
function RecentStrip({ cases, letters }: { cases: ChatDashboardProps["recentCases"]; letters: ChatDashboardProps["recentLetters"] }) {
  const { locale, t } = useLanguage()
  const copy = t.chat.recent
  const link = "flex min-h-11 items-center gap-3 px-4 py-2 text-sm text-[color:var(--text)] transition-colors hover:bg-white/40 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-inset focus-visible:outline-none"
  return (
    <GlassCard hover={false} className="p-0">
      {cases.length > 0 || letters.length > 0 ? (
        <div className="divide-y divide-white/40">
          <h2 className="px-4 pt-3 pb-1 text-xs font-medium tracking-[0.14em] text-[color:var(--text-muted)] uppercase">{copy.title}</h2>
          {cases.map((item) => (
            <Link key={item.id} href={`${localizedPath("/dashboard", locale)}?case=${item.id}`} className={link}>
              <span className="min-w-0 flex-1 truncate">{item.title}</span>
              <Badge>{copy.cases}</Badge>
            </Link>
          ))}
          {letters.map((item) => (
            <Link key={item.id} href={`${localizedPath("/dashboard", locale)}?view=brief&doc=${item.id}`} className={link}>
              <FileText className="size-4 shrink-0 text-[color:var(--text-muted)]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{item.original_filename}</span>
              <Badge>{copy.letters}</Badge>
            </Link>
          ))}
        </div>
      ) : null}
      <div className={cn("flex flex-wrap", cases.length > 0 || letters.length > 0 ? "border-t border-white/40" : "")}>
        <Link href={`${localizedPath("/dashboard", locale)}?view=overview`} className={cn(link, "flex-1")}>
          <ArrowRight className="size-4 text-[color:var(--text-muted)]" aria-hidden="true" />
          {copy.overview}
        </Link>
        <Link href={`${localizedPath("/dashboard", locale)}?view=mehr`} className={cn(link, "flex-1")}>
          <Settings2 className="size-4 text-[color:var(--text-muted)]" aria-hidden="true" />
          {t.dashboard.more}
        </Link>
      </div>
    </GlassCard>
  )
}
