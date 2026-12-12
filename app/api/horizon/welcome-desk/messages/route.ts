import { NextResponse } from "next/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import type { Database } from "@/lib/office/supabase/database"
import { type WorkerLanguage } from "@/lib/welcome-desk/checklist"
import { workerLanguageOf } from "@/lib/welcome-desk/pilot"
import { isWelcomeDeskScope, withModuleColumn } from "@/lib/welcome-desk/case-module"
import { authorizeWelcomeDeskCase, loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { isWelcomeDeskStaffRole } from "@/lib/welcome-desk/access"
import { openInvite } from "@/lib/welcome-desk/invite-upload"
import { translateSiteMessage } from "@/lib/welcome-desk/translation"
import {
  BUILTIN_TEMPLATES,
  TEMPLATE_VARIABLES,
  renderTemplate,
  type BuiltinTemplateKey,
  type TemplateSendPayload,
} from "@/lib/welcome-desk/message-templates"
import { workerCopy } from "@/lib/welcome-desk/pilot-copy"

const INVITE_TOKEN_HEADER = "x-welcome-desk-invite"

type MessageCase = {
  id: string
  title: string
  institution: string | null
  conversation_locale: string | null
  organization_id: string | null
  owner_id: string
  horizon_module: string | null
  module?: string | null
}

export const runtime = "nodejs"

type SiteMessage = Database["public"]["Tables"]["welcome_desk_site_messages"]["Row"]
type Pulse = NonNullable<SiteMessage["status_tag"]>
const PULSES: readonly Pulse[] = ["on_site", "issue", "done"]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MESSAGES_SELECT = "id, owner_id, case_id, sender_role, status_tag, original_text, original_lang, translated_text_de, translated_text_worker, created_at"
const isPulse = (value: unknown): value is Pulse =>
  typeof value === "string" && (PULSES as readonly string[]).includes(value)
const isMissingTable = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))

function workerPulseText(language: WorkerLanguage, status: Pulse): string {
  const copy = workerCopy[language]
  if (status === "on_site") return copy.pulseOnSite
  if (status === "issue") return copy.pulseIssue
  return copy.pulseDone
}

function unavailableResponse(error: { code?: string; message?: string } | null) {
  return NextResponse.json(
    { code: isMissingTable(error) ? "SITE_MESSAGES_NOT_CONFIGURED" : "SITE_MESSAGES_UNAVAILABLE" },
    { status: 503 },
  )
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  // The worker invite token travels in a header, never in the query string, so it
  // does not end up in access logs, browser history or Referer headers.
  const token = request.headers.get(INVITE_TOKEN_HEADER)
  if (url.searchParams.has("token")) return NextResponse.json({ code: "WELCOME_DESK_TOKEN_IN_QUERY" }, { status: 400 })
  if (token) {
    const invite = await openInvite(token)
    if (!invite) return NextResponse.json({ code: "WELCOME_DESK_INVITE_INVALID" }, { status: 404 })
    // The worker read is a 3 s poll: kept in memory so it does not cost a database round trip each time.
    const rate = checkRateLimit(`welcome-desk-messages:worker-read:${invite.caseId}`, { limit: 180, windowMs: 10 * 60_000 })
    if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
    const admin = createAdminClient()
    if (!admin) return NextResponse.json({ code: "SITE_MESSAGES_UNAVAILABLE" }, { status: 503 })
    const { data, error } = await admin
      .from("welcome_desk_site_messages")
      .select(MESSAGES_SELECT)
      .eq("owner_id", invite.ownerId)
      .eq("case_id", invite.caseId)
      .order("created_at", { ascending: true })
      .limit(100)
    if (error) return unavailableResponse(error)
    return NextResponse.json({ messages: data ?? [], language: invite.language }, { status: 200, headers: { "Cache-Control": "no-store" } })
  }

  const caseId = url.searchParams.get("caseId")
  if (caseId && !UUID.test(caseId)) return NextResponse.json({ code: "WELCOME_DESK_CASE_INVALID" }, { status: 400 })
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  if (caseId) {
    const authorization = await authorizeWelcomeDeskCase(supabase, user.id, caseId)
    if (authorization.kind === "unavailable") {
      return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
    }
    if (authorization.kind !== "allowed") {
      return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
    }
    const { data, error } = await supabase
      .from("welcome_desk_site_messages")
      .select(MESSAGES_SELECT)
      .eq("owner_id", authorization.caseRecord.owner_id)
      .eq("case_id", caseId)
      .order("created_at", { ascending: true })
      .limit(100)
    if (error) return unavailableResponse(error)
    return NextResponse.json({ messages: data ?? [] }, { status: 200, headers: { "Cache-Control": "no-store" } })
  }

  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) {
    return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  }
  const organizationIds = memberships
    .filter((membership) => isWelcomeDeskStaffRole(membership.role))
    .map((membership) => membership.organizationId)
  if (organizationIds.length === 0) {
    return NextResponse.json({ code: "WELCOME_DESK_AGENCY_ACCESS_REQUIRED" }, { status: 403 })
  }
  const { data: cases, error: casesError } = await withModuleColumn<MessageCase[]>((hasModule) =>
    supabase
      .from("cases")
      .select(hasModule
        ? "id, title, institution, conversation_locale, organization_id, owner_id, horizon_module, module"
        : "id, title, institution, conversation_locale, organization_id, owner_id, horizon_module")
      .in("organization_id", organizationIds)
      .eq("horizon_module", "unterlagen_erklaeren")
      .order("created_at", { ascending: false })
      .limit(200) as unknown as PromiseLike<{ data: MessageCase[] | null; error: { code?: string | null; message?: string | null } | null }>,
  )
  if (casesError) return NextResponse.json({ code: "WELCOME_DESK_CASES_UNAVAILABLE" }, { status: 503 })
  const workers = (cases ?? []).filter((item) =>
    item.horizon_module === "unterlagen_erklaeren" &&
    isWelcomeDeskScope(item),
  )
  if (workers.length === 0) return NextResponse.json({ workers: [] }, { status: 200, headers: { "Cache-Control": "no-store" } })

  const caseIds = workers.map((item) => item.id)
  const { data: messages, error } = await supabase
    .from("welcome_desk_site_messages")
    .select(MESSAGES_SELECT)
    .in("case_id", caseIds)
    .order("created_at", { ascending: false })
    .limit(500)
  if (error) return unavailableResponse(error)

  const latest = new Map<string, SiteMessage>()
  const latestPulse = new Map<string, SiteMessage>()
  for (const message of messages ?? []) {
    const row = message as SiteMessage
    if (!latest.has(row.case_id)) latest.set(row.case_id, row)
    if (row.status_tag && !latestPulse.has(row.case_id)) latestPulse.set(row.case_id, row)
  }
  const result = workers.map((item) => {
    const message = latest.get(item.id)
    const pulse = latestPulse.get(item.id)
    const parts = item.title.split(" · ")
    return {
      caseId: item.id,
      name: parts.length >= 2 ? parts[1] : item.title,
      site: item.institution ?? "",
      language: workerLanguageOf(item.conversation_locale),
      statusTag: pulse?.status_tag ?? null,
      latestMessageAt: message?.created_at ?? null,
      latestSenderRole: message?.sender_role ?? null,
      latestOriginalText: message?.original_text ?? null,
      latestTranslatedTextDe: message?.translated_text_de ?? null,
    }
  })
  return NextResponse.json({ workers: result }, { status: 200, headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  const parsed = await request.json().catch(() => null) as {
    token?: unknown
    caseId?: unknown
    text?: unknown
    statusTag?: unknown
    templateKey?: unknown
    variables?: unknown
  } | null
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
  }
  const body = parsed

  const token = typeof body.token === "string" ? body.token : null
  const statusTag = body.statusTag == null ? null : body.statusTag
  if (statusTag !== null && !isPulse(statusTag)) {
    return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
  }
  const rawText = typeof body.text === "string" ? body.text.trim() : ""
  let templatePayload: TemplateSendPayload | null = null
  if (Object.hasOwn(body, "templateKey")) {
    if (
      typeof body.templateKey !== "string" ||
      !BUILTIN_TEMPLATES.some((template) => template.key === body.templateKey) ||
      !body.variables ||
      typeof body.variables !== "object" ||
      Array.isArray(body.variables)
    ) {
      return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
    }
    const variables = body.variables as Record<string, unknown>
    const variableEntries = Object.entries(variables)
    if (variableEntries.some(([key, value]) =>
      !TEMPLATE_VARIABLES.includes(key as (typeof TEMPLATE_VARIABLES)[number]) || typeof value !== "string",
    )) {
      return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
    }
    templatePayload = {
      templateKey: body.templateKey as BuiltinTemplateKey,
      variables: variables as TemplateSendPayload["variables"],
    }
  }
  if (
    rawText.length > 2000 ||
    (statusTag === null && rawText.length === 0 && !templatePayload) ||
    (templatePayload && (token || statusTag !== null || rawText.length > 0))
  ) {
    return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
  }

  let ownerId: string
  let caseId: string
  let sourceLanguage: WorkerLanguage
  let senderRole: SiteMessage["sender_role"]
  let workerLanguage: WorkerLanguage
  let managerClient: Awaited<ReturnType<typeof createClient>> | null = null

  if (token) {
    if (templatePayload) return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
    const invite = await openInvite(token)
    if (!invite) return NextResponse.json({ code: "WELCOME_DESK_INVITE_INVALID" }, { status: 404 })
    const rate = await checkRateLimitDurable(`welcome-desk-messages:worker-write:${invite.caseId}`, { limit: 60, windowMs: 10 * 60_000 })
    if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
    ownerId = invite.ownerId
    caseId = invite.caseId
    sourceLanguage = invite.language
    workerLanguage = invite.language
    senderRole = "worker"
  } else {
    if (typeof body.caseId !== "string" || !UUID.test(body.caseId) || statusTag !== null || (!rawText && !templatePayload)) {
      return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
    }
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
    managerClient = supabase
    const rate = await checkRateLimitDurable(`welcome-desk-messages:manager:${user.id}`, { limit: 120, windowMs: 10 * 60_000 })
    if (!rate.allowed) return NextResponse.json({ code: "WELCOME_DESK_RATE_LIMITED" }, { status: 429 })
    const authorization = await authorizeWelcomeDeskCase(supabase, user.id, body.caseId)
    if (authorization.kind === "unavailable") {
      return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
    }
    if (authorization.kind !== "allowed") {
      return NextResponse.json({ code: "WELCOME_DESK_CASE_NOT_FOUND" }, { status: 404 })
    }
    const checklist = await supabase.from("welcome_desk_checklist_items")
      .select("worker_language")
      .eq("owner_id", authorization.caseRecord.owner_id)
      .eq("case_id", body.caseId)
      .limit(1)
      .maybeSingle()
    ownerId = authorization.caseRecord.owner_id
    caseId = body.caseId
    sourceLanguage = "de"
    workerLanguage = workerLanguageOf(
      (checklist.data as { worker_language?: string } | null)?.worker_language ?? authorization.caseRecord.conversation_locale,
    )
    senderRole = "manager"
  }

  const selectedTemplate = templatePayload
    ? BUILTIN_TEMPLATES.find((template) => template.key === templatePayload?.templateKey)
    : null
  const renderedGerman = selectedTemplate
    ? renderTemplate(selectedTemplate.body.de, templatePayload!.variables)
    : null
  const renderedWorker = selectedTemplate
    ? renderTemplate(selectedTemplate.body[workerLanguage], templatePayload!.variables)
    : null
  if (renderedGerman && !renderedGerman.ok || renderedWorker && !renderedWorker.ok) {
    return NextResponse.json({ code: "SITE_MESSAGE_INVALID" }, { status: 400 })
  }

  const originalText = renderedGerman?.ok
    ? renderedGerman.text
    : statusTag && senderRole === "worker"
      ? workerPulseText(workerLanguage, statusTag)
      : rawText
  const translatedTextDe = renderedGerman?.ok
    ? renderedGerman.text
    : senderRole === "manager"
      ? originalText
      : await translateSiteMessage(originalText, sourceLanguage, "de")
  const translatedTextWorker = renderedWorker?.ok
    ? renderedWorker.text
    : senderRole === "worker"
      ? originalText
      : await translateSiteMessage(originalText, sourceLanguage, workerLanguage)
  const row = {
    owner_id: ownerId,
    case_id: caseId,
    sender_role: senderRole,
    status_tag: statusTag as Pulse | null,
    original_text: originalText,
    original_lang: senderRole === "manager" ? "de" : sourceLanguage,
    translated_text_de: translatedTextDe,
    translated_text_worker: translatedTextWorker,
  }

  const writer = senderRole === "manager" ? managerClient : createAdminClient()
  if (!writer) return NextResponse.json({ code: "SITE_MESSAGES_UNAVAILABLE" }, { status: 503 })
  const { data, error } = await writer
    .from("welcome_desk_site_messages")
    .insert(row)
    .select(MESSAGES_SELECT)
    .single()
  if (error) return unavailableResponse(error)
  return NextResponse.json({ message: data }, { status: 201 })
}
