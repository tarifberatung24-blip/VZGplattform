import "server-only"

/**
 * Training Center data access.
 *
 * Staff functions run with the signed-in user's client, so RLS and the table
 * triggers decide what the user may read and write (tenant, approval role,
 * frozen evidence). Worker functions run with the service role, and only after
 * the caller resolved the worker's invite token to one case: every query is
 * scoped to that case.
 */
import { createAdminClient } from "@/lib/office/supabase/admin"
import { workerLanguageOf } from "./pilot"
import type { WelcomeDeskSupabaseClient } from "./server-access"
import {
  isTrainingLanguage,
  nextDueDate,
  isReadConfirmTopic,
  minQuestionsFor,
  parseSourceQuiz,
  parseTranslatedQuiz,
  publicQuiz,
  scoreAnswers,
  summarizeAssignments,
  workerNameFromCaseTitle,
  wrongQuestionIndexes,
  type AssignmentStatus,
  type AssignmentSummary,
  type PublicQuizQuestion,
  type QuizQuestion,
  type TrainingDraftInput,
  type TrainingLanguage,
  type TrainingLegalBasis,
  type TrainingStatus,
  type TrainingTopic,
  type TranslationOrigin,
  type TranslationStatus,
} from "./training"

type Db = WelcomeDeskSupabaseClient
type DbError = { code?: string | null; message?: string | null } | null

export function isMissingTable(error: DbError): boolean {
  if (!error) return false
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|could not find the table/i.test(error.message ?? "")
}

export function isPermissionError(error: DbError): boolean {
  return Boolean(error && (error.code === "42501" || /permission denied|row-level security|only an owner or admin|immutable|not published|no approved translation/i.test(error.message ?? "")))
}

export type TrainingFailure =
  | "TRAINING_NOT_CONFIGURED"
  | "TRAINING_UNAVAILABLE"
  | "TRAINING_NOT_FOUND"
  | "TRAINING_FORBIDDEN"
  | "TRANSLATION_INVALID"
  | "SOURCE_NOT_APPROVED"
  | "QUIZ_TOO_SHORT"

function failure(error: DbError): TrainingFailure {
  if (isMissingTable(error)) return "TRAINING_NOT_CONFIGURED"
  if (isPermissionError(error)) return "TRAINING_FORBIDDEN"
  return "TRAINING_UNAVAILABLE"
}

// ---------------------------------------------------------------------------
// row shapes
// ---------------------------------------------------------------------------

type TrainingRow = {
  id: string
  organization_id: string
  title: string
  topic: TrainingTopic
  legal_basis: TrainingLegalBasis
  recurrence_months: number | null
  pass_percent: number
  current_version: number
  status: TrainingStatus
  created_at: string
  updated_at: string
}

type VersionRow = {
  id: string
  training_id: string
  version: number
  source_language: string
  detected_language: string | null
  source_title: string
  source_body: string
  quiz: unknown
  created_at: string
}

type TranslationRow = {
  id: string
  version_id: string
  training_id: string
  language: string
  title: string
  body: string
  quiz: unknown
  origin: TranslationOrigin
  status: TranslationStatus
  approved_by: string | null
  approved_at: string | null
  content_sha256: string
  updated_at: string
}

type AssignmentRow = {
  id: string
  organization_id: string
  training_id: string
  version_id: string
  case_id: string
  owner_id: string
  language: string
  status: AssignmentStatus
  due_date: string | null
  attempts: number
  score_percent: number | null
  completed_at: string | null
  assigned_at: string
}

const TRAINING_SELECT = "id, organization_id, title, topic, legal_basis, recurrence_months, pass_percent, current_version, status, created_at, updated_at"
const VERSION_SELECT = "id, training_id, version, source_language, detected_language, source_title, source_body, quiz, created_at"
const TRANSLATION_SELECT = "id, version_id, training_id, language, title, body, quiz, origin, status, approved_by, approved_at, content_sha256, updated_at"
const ASSIGNMENT_SELECT = "id, organization_id, training_id, version_id, case_id, owner_id, language, status, due_date, attempts, score_percent, completed_at, assigned_at"

// ---------------------------------------------------------------------------
// staff: list and detail
// ---------------------------------------------------------------------------

export type TrainingListItem = {
  id: string
  organizationId: string
  title: string
  topic: TrainingTopic
  legalBasis: TrainingLegalBasis
  status: TrainingStatus
  currentVersion: number
  recurrenceMonths: number | null
  passPercent: number
  sourceLanguage: string | null
  translations: Array<{ language: string; status: TranslationStatus; origin: TranslationOrigin }>
  summary: AssignmentSummary
  updatedAt: string
}

export async function listTrainings(supabase: Db, organizationIds: string[]): Promise<{ ok: true; trainings: TrainingListItem[] } | { ok: false; error: TrainingFailure }> {
  if (organizationIds.length === 0) return { ok: true, trainings: [] }
  const trainings = await supabase.from("welcome_desk_trainings").select(TRAINING_SELECT).in("organization_id", organizationIds).order("updated_at", { ascending: false }).limit(200)
  if (trainings.error) return { ok: false, error: failure(trainings.error) }
  const rows = (trainings.data ?? []) as TrainingRow[]
  if (rows.length === 0) return { ok: true, trainings: [] }
  const ids = rows.map((row) => row.id)
  const [versions, translations, assignments] = await Promise.all([
    supabase.from("welcome_desk_training_versions").select("id, training_id, version, source_language").in("training_id", ids),
    supabase.from("welcome_desk_training_translations").select("version_id, training_id, language, status, origin").in("training_id", ids),
    supabase.from("welcome_desk_training_assignments").select("training_id, version_id, status, due_date").in("training_id", ids).limit(5000),
  ])
  const error = versions.error ?? translations.error ?? assignments.error
  if (error) return { ok: false, error: failure(error) }
  const versionRows = (versions.data ?? []) as Array<{ id: string; training_id: string; version: number; source_language: string }>
  const translationRows = (translations.data ?? []) as Array<{ version_id: string; training_id: string; language: string; status: TranslationStatus; origin: TranslationOrigin }>
  const assignmentRows = (assignments.data ?? []) as Array<{ training_id: string; version_id: string; status: AssignmentStatus; due_date: string | null }>

  return {
    ok: true,
    trainings: rows.map((row) => {
      const current = versionRows.find((version) => version.training_id === row.id && version.version === row.current_version)
      return {
        id: row.id,
        organizationId: row.organization_id,
        title: row.title,
        topic: row.topic,
        legalBasis: row.legal_basis,
        status: row.status,
        currentVersion: row.current_version,
        recurrenceMonths: row.recurrence_months,
        passPercent: row.pass_percent,
        sourceLanguage: current?.source_language ?? null,
        translations: translationRows
          .filter((translation) => translation.version_id === current?.id)
          .map(({ language, status, origin }) => ({ language, status, origin })),
        // Progress counts the current version only: an older version's tasks are history.
        summary: summarizeAssignments(assignmentRows.filter((assignment) => assignment.version_id === current?.id)),
        updatedAt: row.updated_at,
      }
    }),
  }
}

export type TrainingDetail = {
  training: TrainingListItem
  version: { id: string; version: number; sourceLanguage: TrainingLanguage; detectedLanguage: string | null; title: string; body: string; quiz: QuizQuestion[] }
  translations: Array<{ id: string; language: string; title: string; body: string; quiz: PublicQuizQuestion[]; origin: TranslationOrigin; status: TranslationStatus; approvedAt: string | null; contentSha256: string }>
  assignments: Array<{ id: string; caseId: string; worker: string; language: string; status: AssignmentStatus; dueDate: string | null; attempts: number; scorePercent: number | null; completedAt: string | null; assignedAt: string; version: number }>
}

type Loaded = { training: TrainingRow; version: VersionRow; translations: TranslationRow[] }

async function loadTraining(supabase: Db, trainingId: string): Promise<{ ok: true; value: Loaded } | { ok: false; error: TrainingFailure }> {
  const training = await supabase.from("welcome_desk_trainings").select(TRAINING_SELECT).eq("id", trainingId).maybeSingle()
  if (training.error) return { ok: false, error: failure(training.error) }
  if (!training.data) return { ok: false, error: "TRAINING_NOT_FOUND" }
  const row = training.data as TrainingRow
  const version = await supabase.from("welcome_desk_training_versions").select(VERSION_SELECT).eq("training_id", row.id).eq("version", row.current_version).maybeSingle()
  if (version.error) return { ok: false, error: failure(version.error) }
  if (!version.data) return { ok: false, error: "TRAINING_NOT_FOUND" }
  const translations = await supabase.from("welcome_desk_training_translations").select(TRANSLATION_SELECT).eq("version_id", (version.data as VersionRow).id)
  if (translations.error) return { ok: false, error: failure(translations.error) }
  return { ok: true, value: { training: row, version: version.data as VersionRow, translations: (translations.data ?? []) as TranslationRow[] } }
}

function sourceQuiz(version: VersionRow): QuizQuestion[] {
  // Stored rows were validated on write; an empty quiz is a read-and-confirm topic.
  const parsed = parseSourceQuiz(version.quiz, 0)
  return parsed.ok ? parsed.quiz : []
}

function translatedQuiz(translation: TranslationRow, source: QuizQuestion[]): PublicQuizQuestion[] {
  const parsed = parseTranslatedQuiz(translation.quiz, source)
  return parsed.ok ? parsed.quiz : []
}

/** Worker display names and languages for Welcome Desk cases the staff user can read. */
export async function loadWorkerCases(supabase: Db, caseIds: string[]): Promise<Map<string, { name: string; ownerId: string; organizationId: string | null; language: TrainingLanguage }>> {
  const result = new Map<string, { name: string; ownerId: string; organizationId: string | null; language: TrainingLanguage }>()
  if (caseIds.length === 0) return result
  const cases = await supabase.from("cases").select("id, owner_id, title, organization_id, conversation_locale").in("id", caseIds)
  const steps = await supabase.from("welcome_desk_checklist_items").select("case_id, worker_language").in("case_id", caseIds)
  const languages = new Map<string, string>()
  for (const step of (steps.data ?? []) as Array<{ case_id: string; worker_language: string }>) {
    if (!languages.has(step.case_id)) languages.set(step.case_id, step.worker_language)
  }
  for (const row of (cases.data ?? []) as Array<{ id: string; owner_id: string; title: string; organization_id: string | null; conversation_locale: string | null }>) {
    if (!row.title.startsWith("Welcome Desk ·")) continue
    result.set(row.id, {
      name: workerNameFromCaseTitle(row.title),
      ownerId: row.owner_id,
      organizationId: row.organization_id,
      language: workerLanguageOf(languages.get(row.id) ?? row.conversation_locale),
    })
  }
  return result
}

export async function getTrainingDetail(supabase: Db, trainingId: string): Promise<{ ok: true; detail: TrainingDetail } | { ok: false; error: TrainingFailure }> {
  const loaded = await loadTraining(supabase, trainingId)
  if (!loaded.ok) return loaded
  const { training, version, translations } = loaded.value
  const assignments = await supabase.from("welcome_desk_training_assignments").select(ASSIGNMENT_SELECT).eq("training_id", training.id).order("assigned_at", { ascending: false }).limit(2000)
  if (assignments.error) return { ok: false, error: failure(assignments.error) }
  const assignmentRows = (assignments.data ?? []) as AssignmentRow[]
  const versions = await supabase.from("welcome_desk_training_versions").select("id, version").eq("training_id", training.id)
  const versionNumber = new Map(((versions.data ?? []) as Array<{ id: string; version: number }>).map((row) => [row.id, row.version]))
  const workers = await loadWorkerCases(supabase, [...new Set(assignmentRows.map((row) => row.case_id))])
  const quiz = sourceQuiz(version)
  const currentAssignments = assignmentRows.filter((row) => row.version_id === version.id)

  return {
    ok: true,
    detail: {
      training: {
        id: training.id,
        organizationId: training.organization_id,
        title: training.title,
        topic: training.topic,
        legalBasis: training.legal_basis,
        status: training.status,
        currentVersion: training.current_version,
        recurrenceMonths: training.recurrence_months,
        passPercent: training.pass_percent,
        sourceLanguage: version.source_language,
        translations: translations.map(({ language, status, origin }) => ({ language, status, origin })),
        summary: summarizeAssignments(currentAssignments),
        updatedAt: training.updated_at,
      },
      version: {
        id: version.id,
        version: version.version,
        sourceLanguage: isTrainingLanguage(version.source_language) ? version.source_language : "de",
        detectedLanguage: version.detected_language,
        title: version.source_title,
        body: version.source_body,
        quiz,
      },
      translations: translations.map((row) => ({
        id: row.id,
        language: row.language,
        title: row.title,
        body: row.body,
        quiz: translatedQuiz(row, quiz),
        origin: row.origin,
        status: row.status,
        approvedAt: row.approved_at,
        contentSha256: row.content_sha256,
      })),
      assignments: assignmentRows.map((row) => ({
        id: row.id,
        caseId: row.case_id,
        worker: workers.get(row.case_id)?.name ?? "—",
        language: row.language,
        status: row.status,
        dueDate: row.due_date,
        attempts: row.attempts,
        scorePercent: row.score_percent,
        completedAt: row.completed_at,
        assignedAt: row.assigned_at,
        version: versionNumber.get(row.version_id) ?? 0,
      })),
    },
  }
}

// ---------------------------------------------------------------------------
// staff: writes
// ---------------------------------------------------------------------------

export async function createTraining(supabase: Db, input: TrainingDraftInput, detectedLanguage: string | null): Promise<{ ok: true; id: string } | { ok: false; error: TrainingFailure }> {
  const training = await supabase
    .from("welcome_desk_trainings")
    .insert({
      organization_id: input.organizationId,
      title: input.title,
      topic: input.topic,
      legal_basis: input.legalBasis,
      recurrence_months: input.recurrenceMonths,
      pass_percent: input.passPercent,
    })
    .select("id")
    .single()
  if (training.error || !training.data) return { ok: false, error: failure(training.error) }
  const trainingId = (training.data as { id: string }).id
  const created = await insertVersion(supabase, trainingId, 1, input, detectedLanguage)
  if (!created.ok) {
    // Best effort: do not leave an empty training behind (only owner/admin may delete).
    await supabase.from("welcome_desk_trainings").delete().eq("id", trainingId)
    return created
  }
  return { ok: true, id: trainingId }
}

async function insertVersion(
  supabase: Db,
  trainingId: string,
  version: number,
  input: Pick<TrainingDraftInput, "organizationId" | "title" | "body" | "quiz" | "sourceLanguage">,
  detectedLanguage: string | null,
): Promise<{ ok: true; versionId: string } | { ok: false; error: TrainingFailure }> {
  const inserted = await supabase
    .from("welcome_desk_training_versions")
    .insert({
      training_id: trainingId,
      organization_id: input.organizationId,
      version,
      source_language: input.sourceLanguage,
      detected_language: detectedLanguage,
      source_title: input.title,
      source_body: input.body,
      quiz: input.quiz,
    })
    .select("id")
    .single()
  if (inserted.error || !inserted.data) return { ok: false, error: failure(inserted.error) }
  const versionId = (inserted.data as { id: string }).id
  // The source text is itself a "translation" row, so a worker who reads the
  // source language goes through the same human approval as everyone else.
  const source = await supabase.from("welcome_desk_training_translations").insert({
    version_id: versionId,
    training_id: trainingId,
    organization_id: input.organizationId,
    language: input.sourceLanguage,
    title: input.title,
    body: input.body,
    quiz: publicQuiz(input.quiz),
    origin: "source",
  })
  if (source.error) return { ok: false, error: failure(source.error) }
  return { ok: true, versionId }
}

/** A changed instruction is a new version: earlier evidence keeps pointing at the text the worker saw. */
export async function createNewVersion(
  supabase: Db,
  trainingId: string,
  input: Pick<TrainingDraftInput, "title" | "body" | "quiz" | "sourceLanguage">,
  detectedLanguage: string | null,
): Promise<{ ok: true; version: number } | { ok: false; error: TrainingFailure }> {
  const loaded = await loadTraining(supabase, trainingId)
  if (!loaded.ok) return loaded
  if (input.quiz.length < minQuestionsFor(loaded.value.training.topic)) return { ok: false, error: "QUIZ_TOO_SHORT" }
  const next = loaded.value.training.current_version + 1
  const created = await insertVersion(supabase, trainingId, next, { ...input, organizationId: loaded.value.training.organization_id }, detectedLanguage)
  if (!created.ok) return created
  const updated = await supabase.from("welcome_desk_trainings").update({ current_version: next, title: input.title }).eq("id", trainingId)
  if (updated.error) return { ok: false, error: failure(updated.error) }
  return { ok: true, version: next }
}

export async function saveTranslation(
  supabase: Db,
  trainingId: string,
  input: { language: TrainingLanguage; title: string; body: string; quiz: unknown; origin: "manual" | "ai_draft" },
): Promise<{ ok: true } | { ok: false; error: TrainingFailure }> {
  const loaded = await loadTraining(supabase, trainingId)
  if (!loaded.ok) return loaded
  const { training, version, translations } = loaded.value
  const quiz = parseTranslatedQuiz(input.quiz, sourceQuiz(version))
  if (!quiz.ok) return { ok: false, error: "TRANSLATION_INVALID" }
  const existing = translations.find((row) => row.language === input.language)
  // Editing the source-language row keeps its "source" origin.
  const origin = existing?.origin === "source" ? "source" : input.origin
  const result = existing
    ? await supabase.from("welcome_desk_training_translations").update({ title: input.title, body: input.body, quiz: quiz.quiz, origin, status: "draft" }).eq("id", existing.id)
    : await supabase.from("welcome_desk_training_translations").insert({
      version_id: version.id,
      training_id: training.id,
      organization_id: training.organization_id,
      language: input.language,
      title: input.title,
      body: input.body,
      quiz: quiz.quiz,
      origin,
    })
  if (result.error) return { ok: false, error: failure(result.error) }
  return { ok: true }
}

export async function approveTranslation(supabase: Db, trainingId: string, language: TrainingLanguage): Promise<{ ok: true } | { ok: false; error: TrainingFailure }> {
  const loaded = await loadTraining(supabase, trainingId)
  if (!loaded.ok) return loaded
  const row = loaded.value.translations.find((translation) => translation.language === language)
  if (!row) return { ok: false, error: "TRAINING_NOT_FOUND" }
  if (row.status === "approved") return { ok: true }
  const updated = await supabase.from("welcome_desk_training_translations").update({ status: "approved" }).eq("id", row.id).select("id")
  if (updated.error) return { ok: false, error: failure(updated.error) }
  if ((updated.data ?? []).length === 0) return { ok: false, error: "TRAINING_FORBIDDEN" }
  return { ok: true }
}

export async function setTrainingStatus(supabase: Db, trainingId: string, status: "published" | "archived"): Promise<{ ok: true } | { ok: false; error: TrainingFailure }> {
  const loaded = await loadTraining(supabase, trainingId)
  if (!loaded.ok) return loaded
  if (status === "published") {
    const source = loaded.value.translations.find((row) => row.language === loaded.value.version.source_language)
    if (!source || source.status !== "approved") return { ok: false, error: "SOURCE_NOT_APPROVED" }
  }
  const updated = await supabase.from("welcome_desk_trainings").update({ status }).eq("id", trainingId)
  if (updated.error) return { ok: false, error: failure(updated.error) }
  return { ok: true }
}

export type AssignOutcome = { caseId: string; result: "assigned" | "already_open" | "no_approved_language" | "not_found" | "failed"; language?: string }

export async function assignTraining(supabase: Db, trainingId: string, caseIds: string[], dueDate: string | null): Promise<{ ok: true; outcomes: AssignOutcome[] } | { ok: false; error: TrainingFailure }> {
  const loaded = await loadTraining(supabase, trainingId)
  if (!loaded.ok) return loaded
  const { training, version, translations } = loaded.value
  if (training.status !== "published") return { ok: false, error: "SOURCE_NOT_APPROVED" }
  const approved = new Set(translations.filter((row) => row.status === "approved").map((row) => row.language))
  const workers = await loadWorkerCases(supabase, caseIds)
  const outcomes: AssignOutcome[] = []
  for (const caseId of caseIds) {
    const worker = workers.get(caseId)
    if (!worker || worker.organizationId !== training.organization_id) {
      outcomes.push({ caseId, result: "not_found" })
      continue
    }
    if (!approved.has(worker.language)) {
      outcomes.push({ caseId, result: "no_approved_language", language: worker.language })
      continue
    }
    const inserted = await supabase.from("welcome_desk_training_assignments").insert({
      organization_id: training.organization_id,
      training_id: training.id,
      version_id: version.id,
      case_id: caseId,
      owner_id: worker.ownerId,
      language: worker.language,
      due_date: dueDate,
    })
    if (inserted.error) {
      outcomes.push({ caseId, result: inserted.error.code === "23505" ? "already_open" : "failed", language: worker.language })
    } else {
      outcomes.push({ caseId, result: "assigned", language: worker.language })
    }
  }
  return { ok: true, outcomes }
}

export async function listEvidence(supabase: Db, trainingId: string): Promise<{ ok: true; detail: TrainingDetail; approvals: Map<string, { approvedBy: string | null; approvedAt: string | null; contentSha256: string }> } | { ok: false; error: TrainingFailure }> {
  const detail = await getTrainingDetail(supabase, trainingId)
  if (!detail.ok) return detail
  const translations = await supabase
    .from("welcome_desk_training_translations")
    .select("version_id, language, approved_by, approved_at, content_sha256")
    .eq("training_id", trainingId)
  if (translations.error) return { ok: false, error: failure(translations.error) }
  const versions = await supabase.from("welcome_desk_training_versions").select("id, version").eq("training_id", trainingId)
  const versionNumber = new Map(((versions.data ?? []) as Array<{ id: string; version: number }>).map((row) => [row.id, row.version]))
  const approvals = new Map<string, { approvedBy: string | null; approvedAt: string | null; contentSha256: string }>()
  for (const row of (translations.data ?? []) as Array<{ version_id: string; language: string; approved_by: string | null; approved_at: string | null; content_sha256: string }>) {
    approvals.set(`${versionNumber.get(row.version_id) ?? 0}:${row.language}`, { approvedBy: row.approved_by, approvedAt: row.approved_at, contentSha256: row.content_sha256 })
  }
  return { ok: true, detail: detail.detail, approvals }
}

// ---------------------------------------------------------------------------
// worker (service role, scoped to the invite's case)
// ---------------------------------------------------------------------------

export type WorkerTrainingItem = {
  assignmentId: string
  title: string
  status: AssignmentStatus
  dueDate: string | null
  scorePercent: number | null
  completedAt: string | null
  /** Company rules are read-and-confirm; the worker app lists them under "Conditions". */
  readConfirm: boolean
}

export type WorkerTrainingContent = {
  assignmentId: string
  status: AssignmentStatus
  title: string
  body: string
  quiz: PublicQuizQuestion[]
  passPercent: number
  version: number
  language: string
  scorePercent: number | null
  readConfirm: boolean
}

type AdminDb = NonNullable<ReturnType<typeof createAdminClient>>

export async function listWorkerTrainings(caseId: string, ownerId: string): Promise<WorkerTrainingItem[] | null> {
  const admin = createAdminClient()
  if (!admin) return null
  const assignments = await admin
    .from("welcome_desk_training_assignments")
    .select(ASSIGNMENT_SELECT)
    .eq("case_id", caseId)
    .eq("owner_id", ownerId)
    .order("assigned_at", { ascending: false })
    .limit(100)
  if (assignments.error) return isMissingTable(assignments.error) ? [] : null
  const rows = (assignments.data ?? []) as AssignmentRow[]
  if (rows.length === 0) return []
  const titles = await workerTranslations(admin, rows)
  const trainings = await admin.from("welcome_desk_trainings").select("id, status, topic").in("id", [...new Set(rows.map((row) => row.training_id))])
  const trainingRows = (trainings.data ?? []) as Array<{ id: string; status: string; topic: string }>
  const archived = new Set(trainingRows.filter((row) => row.status === "archived").map((row) => row.id))
  const readConfirm = new Set(trainingRows.filter((row) => isReadConfirmTopic(row.topic)).map((row) => row.id))
  return rows
    .filter((row) => !archived.has(row.training_id) || row.status === "passed")
    .map((row) => ({
      assignmentId: row.id,
      title: titles.get(`${row.version_id}:${row.language}`)?.title ?? "—",
      status: row.status,
      dueDate: row.due_date,
      scorePercent: row.score_percent,
      completedAt: row.completed_at,
      readConfirm: readConfirm.has(row.training_id),
    }))
}

async function workerTranslations(admin: AdminDb, rows: AssignmentRow[]): Promise<Map<string, TranslationRow>> {
  const translations = await admin
    .from("welcome_desk_training_translations")
    .select(TRANSLATION_SELECT)
    .in("version_id", [...new Set(rows.map((row) => row.version_id))])
    .eq("status", "approved")
  const map = new Map<string, TranslationRow>()
  for (const row of (translations.data ?? []) as TranslationRow[]) map.set(`${row.version_id}:${row.language}`, row)
  return map
}

async function loadWorkerAssignment(admin: AdminDb, caseId: string, ownerId: string, assignmentId: string) {
  const assignment = await admin
    .from("welcome_desk_training_assignments")
    .select(ASSIGNMENT_SELECT)
    .eq("id", assignmentId)
    .eq("case_id", caseId)
    .eq("owner_id", ownerId)
    .maybeSingle()
  if (assignment.error || !assignment.data) return null
  const row = assignment.data as AssignmentRow
  const [training, version, translation] = await Promise.all([
    admin.from("welcome_desk_trainings").select(TRAINING_SELECT).eq("id", row.training_id).maybeSingle(),
    admin.from("welcome_desk_training_versions").select(VERSION_SELECT).eq("id", row.version_id).maybeSingle(),
    admin.from("welcome_desk_training_translations").select(TRANSLATION_SELECT).eq("version_id", row.version_id).eq("language", row.language).eq("status", "approved").maybeSingle(),
  ])
  if (!training.data || !version.data || !translation.data) return null
  return { assignment: row, training: training.data as TrainingRow, version: version.data as VersionRow, translation: translation.data as TranslationRow }
}

export async function getWorkerTraining(caseId: string, ownerId: string, assignmentId: string): Promise<WorkerTrainingContent | null> {
  const admin = createAdminClient()
  if (!admin) return null
  const loaded = await loadWorkerAssignment(admin, caseId, ownerId, assignmentId)
  if (!loaded) return null
  const quiz = sourceQuiz(loaded.version)
  return {
    assignmentId: loaded.assignment.id,
    status: loaded.assignment.status,
    title: loaded.translation.title,
    body: loaded.translation.body,
    quiz: translatedQuiz(loaded.translation, quiz),
    passPercent: loaded.training.pass_percent,
    version: loaded.version.version,
    language: loaded.translation.language,
    scorePercent: loaded.assignment.score_percent,
    readConfirm: isReadConfirmTopic(loaded.training.topic),
  }
}

export type SubmitResult =
  | { ok: true; passed: boolean; scorePercent: number; wrong: number[]; nextDueDate: string | null }
  | { ok: false; error: "NOT_FOUND" | "ANSWERS_INVALID" | "CONFIRMATION_REQUIRED" | "ALREADY_PASSED" | "TOO_MANY_ATTEMPTS" | "UNAVAILABLE" }

export const MAX_ATTEMPTS = 5

/**
 * Scores and records one attempt. The evidence row is written before the
 * assignment is updated, so a crash between the two leaves evidence, never a
 * result without evidence.
 */
export async function submitWorkerTraining(caseId: string, ownerId: string, assignmentId: string, input: { answers: unknown; confirmedRead: unknown }): Promise<SubmitResult> {
  const admin = createAdminClient()
  if (!admin) return { ok: false, error: "UNAVAILABLE" }
  if (input.confirmedRead !== true) return { ok: false, error: "CONFIRMATION_REQUIRED" }
  const loaded = await loadWorkerAssignment(admin, caseId, ownerId, assignmentId)
  if (!loaded) return { ok: false, error: "NOT_FOUND" }
  const { assignment, training, version, translation } = loaded
  if (assignment.status === "passed") return { ok: false, error: "ALREADY_PASSED" }
  if (assignment.attempts >= MAX_ATTEMPTS) return { ok: false, error: "TOO_MANY_ATTEMPTS" }
  const quiz = sourceQuiz(version)
  const score = scoreAnswers(quiz, input.answers, training.pass_percent)
  if (!score.ok) return { ok: false, error: "ANSWERS_INVALID" }

  const evidence = await admin.from("welcome_desk_training_attempts").insert({
    assignment_id: assignment.id,
    organization_id: assignment.organization_id,
    training_id: assignment.training_id,
    version_id: assignment.version_id,
    version: version.version,
    translation_id: translation.id,
    language: translation.language,
    content_sha256: translation.content_sha256,
    answers: score.answers,
    score_percent: score.scorePercent,
    passed: score.passed,
    confirmed_read: true,
  })
  if (evidence.error) return { ok: false, error: "UNAVAILABLE" }

  const completedAt = new Date().toISOString()
  const updated = await admin
    .from("welcome_desk_training_assignments")
    .update({
      status: score.passed ? "passed" : (assignment.attempts + 1 >= MAX_ATTEMPTS ? "failed" : "open"),
      attempts: assignment.attempts + 1,
      score_percent: score.scorePercent,
      completed_at: score.passed ? completedAt : null,
    })
    .eq("id", assignment.id)
    .eq("attempts", assignment.attempts)
  if (updated.error) return { ok: false, error: "UNAVAILABLE" }

  return {
    ok: true,
    passed: score.passed,
    scorePercent: score.scorePercent,
    wrong: score.passed ? [] : wrongQuestionIndexes(quiz, score.answers),
    nextDueDate: score.passed ? nextDueDate(completedAt, training.recurrence_months) : null,
  }
}
