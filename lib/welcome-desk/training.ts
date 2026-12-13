/**
 * Welcome Desk Training Center: pure domain rules.
 *
 * A training is a safety instruction an employer gives to its workers (usually a
 * German original) with a short comprehension quiz. Each worker reads it in the
 * language of their Welcome Desk case, after an owner/admin approved that
 * language. The server scores the quiz and stores version, language, text hash,
 * answers, score and time as evidence.
 *
 * Wording rule: HORIZON documents the instruction. It does not certify that the
 * employer met § 12 ArbSchG / § 12 BetrSichV, and the quiz does not replace the
 * practical instruction at the workplace.
 *
 * This module has no I/O, so every rule here is unit-tested.
 */

/** Languages a worker case can have today (welcome_desk_checklist_items.worker_language). */
export const TRAINING_LANGUAGES = ["de", "bg", "ro"] as const
export type TrainingLanguage = (typeof TRAINING_LANGUAGES)[number]

export const TRAINING_TOPICS = [
  "safety",
  "work_equipment",
  "hazardous_substances",
  "fire_protection",
  "first_aid",
  "hygiene",
  "other",
  "company_rules",
] as const
export type TrainingTopic = (typeof TRAINING_TOPICS)[number]

/**
 * Company rules (house rules, working conditions) reuse the training engine as
 * read-and-confirm: same versions, approved translations and evidence, but the
 * quiz is optional. A safety instruction keeps its comprehension quiz.
 */
export const READ_CONFIRM_TOPICS: readonly TrainingTopic[] = ["company_rules"]

export function isReadConfirmTopic(topic: unknown): boolean {
  return typeof topic === "string" && (READ_CONFIRM_TOPICS as readonly string[]).includes(topic)
}

/** The fewest quiz questions a topic needs: none for read-and-confirm topics. */
export function minQuestionsFor(topic: unknown): number {
  return isReadConfirmTopic(topic) ? 0 : TRAINING_LIMITS.questionsMin
}

export const TRAINING_LEGAL_BASES = ["arbschg_12", "betrsichv_12", "gefstoffv_14", "other"] as const
export type TrainingLegalBasis = (typeof TRAINING_LEGAL_BASES)[number]

export type TrainingStatus = "draft" | "published" | "archived"
export type TranslationStatus = "draft" | "approved"
export type TranslationOrigin = "source" | "manual" | "ai_draft"
export type AssignmentStatus = "open" | "passed" | "failed"

export type QuizQuestion = { question: string; options: string[]; correct: number }
export type PublicQuizQuestion = { question: string; options: string[] }

export const TRAINING_LIMITS = {
  titleMax: 200,
  bodyMax: 40_000,
  translatedBodyMax: 60_000,
  questionsMin: 1,
  questionsMax: 10,
  optionsMin: 2,
  optionsMax: 5,
  questionMax: 300,
  optionMax: 200,
  recurrenceMax: 36,
} as const

export function isTrainingLanguage(value: unknown): value is TrainingLanguage {
  return typeof value === "string" && (TRAINING_LANGUAGES as readonly string[]).includes(value)
}

export function isTrainingTopic(value: unknown): value is TrainingTopic {
  return typeof value === "string" && (TRAINING_TOPICS as readonly string[]).includes(value)
}

export function isTrainingLegalBasis(value: unknown): value is TrainingLegalBasis {
  return typeof value === "string" && (TRAINING_LEGAL_BASES as readonly string[]).includes(value)
}

// ---------------------------------------------------------------------------
// language detection (local, no provider: the text never leaves the server)
// ---------------------------------------------------------------------------

export type DetectedLanguage = TrainingLanguage | "en" | "pl" | "uk" | "unknown"
export type LanguageDetection = { language: DetectedLanguage; confidence: number }

const STOPWORDS: Record<"de" | "ro" | "en" | "pl", readonly string[]> = {
  de: ["der", "die", "das", "und", "ist", "nicht", "mit", "für", "den", "sie", "auf", "eine", "ein", "zu", "im", "bei", "werden", "muss", "dürfen", "nur", "oder", "wenn", "vor", "sind"],
  ro: ["și", "este", "nu", "cu", "pentru", "la", "de", "în", "pe", "sau", "trebuie", "un", "o", "care", "se", "sunt", "din", "doar", "înainte"],
  en: ["the", "and", "is", "not", "with", "for", "to", "of", "in", "on", "or", "must", "only", "before", "are", "be", "a", "an"],
  pl: ["i", "jest", "nie", "z", "dla", "na", "w", "lub", "musi", "tylko", "przed", "są", "się", "do", "oraz"],
}

/**
 * Guesses the language of an instruction from its script and common words.
 * Good enough to warn "this does not look German"; the staff member always
 * confirms the source language before publishing.
 */
export function detectLanguage(text: string): LanguageDetection {
  const sample = text.slice(0, 5000).toLowerCase()
  const letters = sample.match(/\p{L}/gu) ?? []
  if (letters.length < 12) return { language: "unknown", confidence: 0 }

  const cyrillic = sample.match(/\p{Script=Cyrillic}/gu) ?? []
  if (cyrillic.length / letters.length > 0.5) {
    // Ukrainian has letters Bulgarian does not use; Bulgarian uses ъ heavily.
    const ukrainian = (sample.match(/[їєіґ]/gu) ?? []).length
    const bulgarian = (sample.match(/ъ/gu) ?? []).length
    if (ukrainian > bulgarian) return { language: "uk", confidence: 0.8 }
    return { language: "bg", confidence: bulgarian > 0 ? 0.9 : 0.7 }
  }

  const words = sample.split(/[^\p{L}]+/u).filter(Boolean)
  if (words.length === 0) return { language: "unknown", confidence: 0 }
  const scores = (Object.keys(STOPWORDS) as Array<keyof typeof STOPWORDS>).map((language) => {
    const set = new Set(STOPWORDS[language])
    const hits = words.filter((word) => set.has(word)).length
    return { language, hits }
  })
  // Diacritics break ties that stopwords alone cannot (de "die" vs ro "de").
  const bonus = (language: keyof typeof STOPWORDS) => {
    if (language === "de") return (sample.match(/[äöüß]/g) ?? []).length * 0.5
    if (language === "ro") return (sample.match(/[ăâîșțşţ]/g) ?? []).length * 0.5
    if (language === "pl") return (sample.match(/[ąćęłńóśźż]/g) ?? []).length * 0.5
    return 0
  }
  const ranked = scores
    .map((entry) => ({ ...entry, score: entry.hits + bonus(entry.language) }))
    .sort((a, b) => b.score - a.score)
  const [best, second] = ranked
  if (!best || best.score === 0) return { language: "unknown", confidence: 0 }
  const confidence = Math.min(0.95, Math.max(0.3, (best.score - (second?.score ?? 0)) / Math.max(best.score, 1) + Math.min(best.hits / words.length, 0.4)))
  return { language: best.language, confidence: Math.round(confidence * 100) / 100 }
}

// ---------------------------------------------------------------------------
// quiz
// ---------------------------------------------------------------------------

export type QuizError = "QUIZ_INVALID" | "QUIZ_TOO_SHORT" | "QUIZ_TOO_LONG" | "QUIZ_QUESTION_INVALID" | "QUIZ_OPTIONS_INVALID" | "QUIZ_CORRECT_INVALID"

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null
  const text = value.replace(/\s+/g, " ").trim()
  if (text.length === 0 || text.length > max) return null
  return text
}

function parseQuestions(raw: unknown, minQuestions: number): { ok: true; questions: PublicQuizQuestion[]; source: unknown[] } | { ok: false; error: QuizError } {
  if (!Array.isArray(raw)) return { ok: false, error: "QUIZ_INVALID" }
  if (raw.length < minQuestions) return { ok: false, error: "QUIZ_TOO_SHORT" }
  if (raw.length > TRAINING_LIMITS.questionsMax) return { ok: false, error: "QUIZ_TOO_LONG" }
  const questions: PublicQuizQuestion[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object") return { ok: false, error: "QUIZ_INVALID" }
    const record = item as Record<string, unknown>
    const question = cleanText(record.question, TRAINING_LIMITS.questionMax)
    if (!question) return { ok: false, error: "QUIZ_QUESTION_INVALID" }
    if (!Array.isArray(record.options)) return { ok: false, error: "QUIZ_OPTIONS_INVALID" }
    if (record.options.length < TRAINING_LIMITS.optionsMin || record.options.length > TRAINING_LIMITS.optionsMax) {
      return { ok: false, error: "QUIZ_OPTIONS_INVALID" }
    }
    const options: string[] = []
    for (const option of record.options) {
      const text = cleanText(option, TRAINING_LIMITS.optionMax)
      if (!text) return { ok: false, error: "QUIZ_OPTIONS_INVALID" }
      options.push(text)
    }
    if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) {
      return { ok: false, error: "QUIZ_OPTIONS_INVALID" }
    }
    questions.push({ question, options })
  }
  return { ok: true, questions, source: raw }
}

/**
 * Validates the source quiz, including the answer key. `minQuestions` is 0 for
 * read-and-confirm topics (see `minQuestionsFor`) and when reading stored rows.
 */
export function parseSourceQuiz(raw: unknown, minQuestions: number = TRAINING_LIMITS.questionsMin): { ok: true; quiz: QuizQuestion[] } | { ok: false; error: QuizError } {
  const parsed = parseQuestions(raw, minQuestions)
  if (!parsed.ok) return parsed
  const quiz: QuizQuestion[] = []
  for (const [index, question] of parsed.questions.entries()) {
    const correct = (parsed.source[index] as Record<string, unknown>).correct
    if (typeof correct !== "number" || !Number.isInteger(correct) || correct < 0 || correct >= question.options.length) {
      return { ok: false, error: "QUIZ_CORRECT_INVALID" }
    }
    quiz.push({ ...question, correct })
  }
  return { ok: true, quiz }
}

/**
 * Validates a translated quiz against the source: same number of questions and
 * the same number of options per question, in the same order, so the source
 * answer key scores every language. Any `correct` field is dropped.
 */
export function parseTranslatedQuiz(raw: unknown, source: readonly QuizQuestion[]): { ok: true; quiz: PublicQuizQuestion[] } | { ok: false; error: QuizError } {
  const parsed = parseQuestions(raw, source.length === 0 ? 0 : TRAINING_LIMITS.questionsMin)
  if (!parsed.ok) return parsed
  if (parsed.questions.length !== source.length) return { ok: false, error: "QUIZ_INVALID" }
  for (const [index, question] of parsed.questions.entries()) {
    if (question.options.length !== source[index].options.length) return { ok: false, error: "QUIZ_OPTIONS_INVALID" }
  }
  return { ok: true, quiz: parsed.questions }
}

/** The quiz as the worker sees it: never the answer key. */
export function publicQuiz(quiz: readonly QuizQuestion[]): PublicQuizQuestion[] {
  return quiz.map(({ question, options }) => ({ question, options: [...options] }))
}

export type ScoreResult =
  | { ok: true; answers: number[]; correct: number; total: number; scorePercent: number; passed: boolean }
  | { ok: false; error: "ANSWERS_INVALID" }

/** Scores the worker's answers on the server against the version's answer key. */
export function scoreAnswers(quiz: readonly QuizQuestion[], raw: unknown, passPercent: number): ScoreResult {
  if (!Array.isArray(raw) || raw.length !== quiz.length) return { ok: false, error: "ANSWERS_INVALID" }
  const answers: number[] = []
  for (const [index, value] of raw.entries()) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= quiz[index].options.length) {
      return { ok: false, error: "ANSWERS_INVALID" }
    }
    answers.push(value)
  }
  const correct = answers.filter((answer, index) => answer === quiz[index].correct).length
  // No questions (read-and-confirm): the confirmed read is the whole result.
  const scorePercent = quiz.length === 0 ? 100 : Math.round((correct / quiz.length) * 100)
  return { ok: true, answers, correct, total: quiz.length, scorePercent, passed: scorePercent >= passPercent }
}

/** Which questions were answered wrongly, by index, so the worker can reread before retrying. */
export function wrongQuestionIndexes(quiz: readonly QuizQuestion[], answers: readonly number[]): number[] {
  return quiz.flatMap((question, index) => (answers[index] === question.correct ? [] : [index]))
}

// ---------------------------------------------------------------------------
// training input
// ---------------------------------------------------------------------------

export type TrainingDraftInput = {
  organizationId: string
  title: string
  topic: TrainingTopic
  legalBasis: TrainingLegalBasis
  recurrenceMonths: number | null
  passPercent: number
  sourceLanguage: TrainingLanguage
  body: string
  quiz: QuizQuestion[]
}

export type TrainingInputError =
  | "ORGANIZATION_REQUIRED"
  | "TITLE_INVALID"
  | "BODY_INVALID"
  | "TOPIC_INVALID"
  | "LEGAL_BASIS_INVALID"
  | "RECURRENCE_INVALID"
  | "PASS_PERCENT_INVALID"
  | "LANGUAGE_INVALID"
  | QuizError

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value)
}

/** Keeps line breaks (an instruction has paragraphs), trims each line, caps blank runs. */
export function cleanBody(value: unknown, max: number = TRAINING_LIMITS.bodyMax): string | null {
  if (typeof value !== "string") return null
  const text = value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  if (text.length === 0 || text.length > max) return null
  return text
}

export function cleanTitle(value: unknown): string | null {
  return cleanText(value, TRAINING_LIMITS.titleMax)
}

export function parseTrainingInput(raw: unknown): { ok: true; input: TrainingDraftInput } | { ok: false; error: TrainingInputError } {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  if (!isUuid(body.organizationId)) return { ok: false, error: "ORGANIZATION_REQUIRED" }
  const title = cleanTitle(body.title)
  if (!title) return { ok: false, error: "TITLE_INVALID" }
  const text = cleanBody(body.body)
  if (!text) return { ok: false, error: "BODY_INVALID" }
  const topic = body.topic ?? "safety"
  if (!isTrainingTopic(topic)) return { ok: false, error: "TOPIC_INVALID" }
  const legalBasis = body.legalBasis ?? "arbschg_12"
  if (!isTrainingLegalBasis(legalBasis)) return { ok: false, error: "LEGAL_BASIS_INVALID" }
  const recurrence = body.recurrenceMonths ?? null
  if (recurrence !== null && (typeof recurrence !== "number" || !Number.isInteger(recurrence) || recurrence < 1 || recurrence > TRAINING_LIMITS.recurrenceMax)) {
    return { ok: false, error: "RECURRENCE_INVALID" }
  }
  const passPercent = body.passPercent ?? 80
  if (typeof passPercent !== "number" || !Number.isInteger(passPercent) || passPercent < 50 || passPercent > 100) {
    return { ok: false, error: "PASS_PERCENT_INVALID" }
  }
  const sourceLanguage = body.sourceLanguage ?? "de"
  if (!isTrainingLanguage(sourceLanguage)) return { ok: false, error: "LANGUAGE_INVALID" }
  const quiz = parseSourceQuiz(body.quiz ?? [], minQuestionsFor(topic))
  if (!quiz.ok) return quiz
  return {
    ok: true,
    input: {
      organizationId: body.organizationId,
      title,
      topic,
      legalBasis,
      recurrenceMonths: recurrence,
      passPercent,
      sourceLanguage,
      body: text,
      quiz: quiz.quiz,
    },
  }
}

// ---------------------------------------------------------------------------
// dates, progress and evidence export
// ---------------------------------------------------------------------------

/** The next repeat date (YYYY-MM-DD, UTC) after a completion, or null without recurrence. */
export function nextDueDate(completedAt: string, recurrenceMonths: number | null): string | null {
  if (!recurrenceMonths) return null
  const date = new Date(completedAt)
  if (Number.isNaN(date.getTime())) return null
  const day = date.getUTCDate()
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + recurrenceMonths, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return target.toISOString().slice(0, 10)
}

export function isValidDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export type AssignmentLike = { status: AssignmentStatus; due_date: string | null }
export type AssignmentSummary = { total: number; passed: number; failed: number; open: number; overdue: number }

/** Counts per status. "Overdue" is an open or failed task past its due date (today in UTC). */
export function summarizeAssignments(rows: readonly AssignmentLike[], today: string = new Date().toISOString().slice(0, 10)): AssignmentSummary {
  const summary: AssignmentSummary = { total: rows.length, passed: 0, failed: 0, open: 0, overdue: 0 }
  for (const row of rows) {
    summary[row.status] += 1
    if (row.status !== "passed" && row.due_date && row.due_date < today) summary.overdue += 1
  }
  return summary
}

export type EvidenceRow = {
  worker: string
  training: string
  version: number
  language: string
  status: AssignmentStatus
  scorePercent: number | null
  attempts: number
  assignedAt: string
  dueDate: string | null
  completedAt: string | null
  approvedBy: string | null
  approvedAt: string | null
  contentSha256: string | null
}

/** Neutralises spreadsheet formulas (CSV injection) and quotes every field. */
function csvField(value: string | number | null): string {
  if (value === null) return ""
  let text = String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export const EVIDENCE_CSV_HEADER = [
  "worker",
  "training",
  "version",
  "language",
  "status",
  "score_percent",
  "attempts",
  "assigned_at",
  "due_date",
  "completed_at",
  "translation_approved_by",
  "translation_approved_at",
  "content_sha256",
] as const

export function evidenceCsv(rows: readonly EvidenceRow[]): string {
  const lines = [EVIDENCE_CSV_HEADER.join(",")]
  for (const row of rows) {
    lines.push([
      row.worker,
      row.training,
      row.version,
      row.language,
      row.status,
      row.scorePercent,
      row.attempts,
      row.assignedAt,
      row.dueDate,
      row.completedAt,
      row.approvedBy,
      row.approvedAt,
      row.contentSha256,
    ].map(csvField).join(","))
  }
  // BOM so Excel opens UTF-8 (Cyrillic, umlauts) correctly.
  return `﻿${lines.join("\r\n")}\r\n`
}

/** "Welcome Desk · Name · Employer" -> "Name". */
export function workerNameFromCaseTitle(title: string): string {
  const parts = title.split("·").map((part) => part.trim())
  return parts.length >= 2 && parts[1] ? parts[1] : title
}
