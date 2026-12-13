"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { ArrowLeft, CheckCircle2, Download, GraduationCap, Languages, Plus, Sparkles, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DeskCard, DeskEmpty, DeskSectionHeader, DeskStatusBadge, type DeskTone } from "@/components/ui/desk"
import { cn } from "@/lib/utils"
import {
  TRAINING_LANGUAGES,
  TRAINING_LEGAL_BASES,
  TRAINING_TOPICS,
  isReadConfirmTopic,
  type AssignmentStatus,
  type AssignmentSummary,
  type PublicQuizQuestion,
  type QuizQuestion,
  type TrainingLanguage,
  type TrainingLegalBasis,
  type TrainingStatus,
  type TrainingTopic,
  type TranslationOrigin,
  type TranslationStatus,
} from "@/lib/welcome-desk/training"
import { fill, trainingStaffCopy, type TrainingStaffCopy } from "@/lib/welcome-desk/training-copy"
import { displayName, type Org, type SiteCase } from "./types"

type ListItem = {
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
}

type Detail = {
  training: ListItem
  version: { id: string; version: number; sourceLanguage: TrainingLanguage; detectedLanguage: string | null; title: string; body: string; quiz: QuizQuestion[] }
  translations: Array<{ id: string; language: string; title: string; body: string; quiz: PublicQuizQuestion[]; origin: TranslationOrigin; status: TranslationStatus; approvedAt: string | null }>
  assignments: Array<{ id: string; caseId: string; worker: string; language: string; status: AssignmentStatus; dueDate: string | null; attempts: number; scorePercent: number | null; completedAt: string | null; version: number }>
  canApprove: boolean
}

type QuizDraft = { question: string; options: string[]; correct: number }
type Screen = { kind: "list" } | { kind: "create" } | { kind: "detail"; id: string } | { kind: "version"; id: string }

const field = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-400"
const area = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400"
const label = "text-xs font-medium text-slate-600"

const statusTone: Record<TrainingStatus, DeskTone> = { draft: "neutral", published: "success", archived: "neutral" }
const assignmentTone: Record<AssignmentStatus, DeskTone> = { open: "warning", passed: "success", failed: "danger" }

function errorText(copy: TrainingStaffCopy, code: string | undefined): string {
  if (code === "TRAINING_NOT_CONFIGURED") return copy.errors.notConfigured
  if (code === "TRAINING_FORBIDDEN") return copy.errors.forbidden
  if (code === "SOURCE_NOT_APPROVED") return copy.errors.sourceNotApproved
  if (code === "TRANSLATION_FAILED" || code === "TRANSLATION_REJECTED" || code === "TRANSLATION_DISABLED") return copy.errors.translationFailed
  if (code && /INVALID|QUIZ_/.test(code)) return copy.errors.invalid
  return copy.errors.generic
}

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
  return { ok: response.ok, data }
}

const emptyQuestion = (): QuizDraft => ({ question: "", options: ["", ""], correct: 0 })

export function TrainingCenter({ locale, cases, orgs }: { locale: string; cases: SiteCase[]; orgs: Org[] }) {
  const copy: TrainingStaffCopy = locale === "bg" ? trainingStaffCopy.bg : trainingStaffCopy.de
  const [screen, setScreen] = useState<Screen>({ kind: "list" })
  const [items, setItems] = useState<ListItem[]>([])
  const [aiEnabled, setAiEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const response = await fetch("/api/horizon/welcome-desk/trainings", { cache: "no-store" }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as { trainings?: ListItem[]; aiTranslation?: boolean; code?: string } | undefined
    if (!response?.ok) setError(errorText(copy, data?.code))
    else {
      setItems(data?.trainings ?? [])
      setAiEnabled(Boolean(data?.aiTranslation))
      setError(null)
    }
    setLoading(false)
  }, [copy])

  useEffect(() => { void load() }, [load])

  const staffOrgs = orgs.filter((org) => org.role !== "worker")
  const go = (next: Screen) => {
    setError(null)
    setNotice(null)
    setScreen(next)
    if (next.kind === "list") void load()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-slate-900">
          <GraduationCap className="size-6 text-slate-500" aria-hidden="true" />
          {copy.title}
        </h1>
        <p className="text-sm text-slate-500">{copy.subtitle}</p>
      </div>
      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p> : null}

      {screen.kind === "list" ? (
        <TrainingList copy={copy} items={items} loading={loading} onOpen={(id) => go({ kind: "detail", id })} onCreate={() => go({ kind: "create" })} />
      ) : screen.kind === "create" ? (
        <SourceForm
          copy={copy}
          orgs={staffOrgs}
          mode="create"
          onCancel={() => go({ kind: "list" })}
          onError={setError}
          onDone={(id, detected) => {
            setScreen({ kind: "detail", id })
            setNotice(fill(copy.detected, { lang: copy.languages[detected as TrainingLanguage] ?? detected }))
          }}
        />
      ) : screen.kind === "version" ? (
        <SourceForm
          copy={copy}
          orgs={staffOrgs}
          mode="version"
          trainingId={screen.id}
          onCancel={() => go({ kind: "detail", id: screen.id })}
          onError={setError}
          onDone={(id) => go({ kind: "detail", id })}
        />
      ) : (
        <TrainingDetail
          key={screen.id}
          copy={copy}
          locale={locale}
          id={screen.id}
          cases={cases}
          aiEnabled={aiEnabled}
          onBack={() => go({ kind: "list" })}
          onNewVersion={() => go({ kind: "version", id: screen.id })}
          onError={setError}
          onNotice={setNotice}
        />
      )}
    </div>
  )
}

function TrainingList({ copy, items, loading, onOpen, onCreate }: { copy: TrainingStaffCopy; items: ListItem[]; loading: boolean; onOpen: (id: string) => void; onCreate: () => void }) {
  return (
    <DeskCard>
      <DeskSectionHeader
        title={copy.title}
        count={items.length}
        action={<Button size="sm" onClick={onCreate} className="min-h-9"><Plus className="size-4" aria-hidden="true" />{copy.newTraining}</Button>}
      />
      {loading ? <DeskEmpty>…</DeskEmpty> : items.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <p className="text-sm font-semibold text-slate-900">{copy.empty}</p>
          <p className="mt-1 text-sm text-slate-500">{copy.emptyHint}</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onOpen(item.id)} className="flex min-h-14 w-full flex-col gap-2 px-4 py-3 text-left hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900">{item.title}</span>
                  <span className="block text-xs text-slate-500">{copy.topics[item.topic]} · {copy.legalBases[item.legalBasis]} · {fill(copy.version, { n: item.currentVersion })}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  {TRAINING_LANGUAGES.map((language) => {
                    const translation = item.translations.find((row) => row.language === language)
                    return (
                      <DeskStatusBadge key={language} tone={translation?.status === "approved" ? "success" : translation ? "warning" : "neutral"}>
                        {language.toUpperCase()} {translation?.status === "approved" ? "✓" : translation ? "…" : "–"}
                      </DeskStatusBadge>
                    )
                  })}
                  <span className="text-xs tabular-nums text-slate-600">{item.summary.passed}/{item.summary.total}</span>
                  <DeskStatusBadge tone={statusTone[item.status]}>{copy.status[item.status]}</DeskStatusBadge>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </DeskCard>
  )
}

function QuizEditor({ copy, quiz, onChange, fixedShape, showCorrect, allowEmpty }: { copy: TrainingStaffCopy; quiz: QuizDraft[]; onChange: (quiz: QuizDraft[]) => void; fixedShape?: boolean; showCorrect: boolean; allowEmpty?: boolean }) {
  const update = (index: number, patch: Partial<QuizDraft>) => onChange(quiz.map((question, i) => (i === index ? { ...question, ...patch } : question)))
  return (
    <div className="space-y-3">
      {quiz.map((question, index) => (
        <fieldset key={index} className="space-y-2 rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-xs font-semibold text-slate-700">{copy.question} {index + 1}</legend>
          <input aria-label={`${copy.question} ${index + 1}`} className={field} value={question.question} maxLength={300} onChange={(event) => update(index, { question: event.target.value })} required />
          {question.options.map((option, optionIndex) => (
            <div key={optionIndex} className="flex items-center gap-2">
              {showCorrect ? (
                <label className="flex min-h-11 shrink-0 items-center gap-1 text-xs text-slate-600">
                  <input type="radio" name={`correct-${index}`} checked={question.correct === optionIndex} onChange={() => update(index, { correct: optionIndex })} />
                  {copy.correct}
                </label>
              ) : null}
              <input
                aria-label={`${copy.option} ${optionIndex + 1}`}
                className={field}
                value={option}
                maxLength={200}
                required
                onChange={(event) => update(index, { options: question.options.map((value, i) => (i === optionIndex ? event.target.value : value)) })}
              />
              {!fixedShape && question.options.length > 2 ? (
                <Button type="button" variant="ghost" size="icon" aria-label={copy.remove} onClick={() => update(index, { options: question.options.filter((_, i) => i !== optionIndex), correct: question.correct >= optionIndex && question.correct > 0 ? question.correct - 1 : question.correct })}>
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ))}
          {!fixedShape ? (
            <div className="flex flex-wrap gap-2">
              {question.options.length < 5 ? <Button type="button" variant="outline" size="sm" onClick={() => update(index, { options: [...question.options, ""] })}>{copy.addOption}</Button> : null}
              {quiz.length > (allowEmpty ? 0 : 1) ? <Button type="button" variant="ghost" size="sm" onClick={() => onChange(quiz.filter((_, i) => i !== index))}>{copy.remove}</Button> : null}
            </div>
          ) : null}
        </fieldset>
      ))}
      {!fixedShape && quiz.length < 10 ? <Button type="button" variant="outline" size="sm" onClick={() => onChange([...quiz, emptyQuestion()])}>{copy.addQuestion}</Button> : null}
    </div>
  )
}

function SourceForm({ copy, orgs, mode, trainingId, onCancel, onDone, onError }: {
  copy: TrainingStaffCopy
  orgs: Org[]
  mode: "create" | "version"
  trainingId?: string
  onCancel: () => void
  onDone: (id: string, detected: string) => void
  onError: (message: string | null) => void
}) {
  const [organizationId, setOrganizationId] = useState(orgs[0]?.organizationId ?? "")
  const [title, setTitle] = useState("")
  const [topic, setTopic] = useState<TrainingTopic>("safety")
  const [legalBasis, setLegalBasis] = useState<TrainingLegalBasis>("arbschg_12")
  const [recurrence, setRecurrence] = useState<string>("12")
  const [passPercent, setPassPercent] = useState(80)
  const [sourceLanguage, setSourceLanguage] = useState<TrainingLanguage>("de")
  const [body, setBody] = useState("")
  const [quiz, setQuiz] = useState<QuizDraft[]>([emptyQuestion()])
  const [versionTopic, setVersionTopic] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  // Company rules are read-and-confirm: the quiz is optional.
  const readConfirm = isReadConfirmTopic(mode === "create" ? topic : versionTopic)

  function changeTopic(next: TrainingTopic) {
    setTopic(next)
    if (isReadConfirmTopic(next)) {
      setLegalBasis("other")
      setRecurrence("")
      setQuiz([])
    } else if (quiz.length === 0) {
      setQuiz([emptyQuestion()])
    }
  }

  useEffect(() => {
    if (mode !== "version" || !trainingId) return
    void fetch(`/api/horizon/welcome-desk/trainings/${trainingId}`, { cache: "no-store" }).then(async (response) => {
      if (!response.ok) return
      const data = (await response.json()) as Detail
      setVersionTopic(data.training.topic)
      setTitle(data.version.title)
      setBody(data.version.body)
      setSourceLanguage(data.version.sourceLanguage)
      setQuiz(data.version.quiz.map((question) => ({ ...question, options: [...question.options] })))
    })
  }, [mode, trainingId])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    onError(null)
    const payload = mode === "create"
      ? { organizationId, title, topic, legalBasis, recurrenceMonths: recurrence ? Number(recurrence) : null, passPercent, sourceLanguage, body, quiz }
      : { action: "new_version", title, body, quiz, sourceLanguage }
    const result = await postJson(mode === "create" ? "/api/horizon/welcome-desk/trainings" : `/api/horizon/welcome-desk/trainings/${trainingId}`, payload)
    setPending(false)
    if (!result.ok) {
      onError(errorText(copy, result.data.code as string | undefined))
      return
    }
    onDone(mode === "create" ? String(result.data.id) : trainingId ?? "", String(result.data.detectedLanguage ?? sourceLanguage))
  }

  return (
    <DeskCard>
      <DeskSectionHeader title={mode === "create" ? copy.newTraining : copy.newVersion} />
      <form onSubmit={(event) => void submit(event)} className="space-y-4 p-4">
        {mode === "version" ? <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{copy.newVersionHint}</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          {mode === "create" && orgs.length > 1 ? (
            <label className="space-y-1"><span className={label}>{copy.fieldOrganization}</span>
              <select className={field} value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>
                {orgs.map((org) => <option key={org.organizationId} value={org.organizationId}>{org.organizationId.slice(0, 8)}</option>)}
              </select>
            </label>
          ) : null}
          <label className="space-y-1 sm:col-span-2"><span className={label}>{copy.fieldTitle}</span>
            <input className={field} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required />
          </label>
          {mode === "create" ? (
            <>
              <label className="space-y-1"><span className={label}>{copy.fieldTopic}</span>
                <select className={field} value={topic} onChange={(event) => changeTopic(event.target.value as TrainingTopic)}>
                  {TRAINING_TOPICS.map((value) => <option key={value} value={value}>{copy.topics[value]}</option>)}
                </select>
              </label>
              <label className="space-y-1"><span className={label}>{copy.fieldLegal}</span>
                <select className={field} value={legalBasis} onChange={(event) => setLegalBasis(event.target.value as TrainingLegalBasis)}>
                  {TRAINING_LEGAL_BASES.map((value) => <option key={value} value={value}>{copy.legalBases[value]}</option>)}
                </select>
              </label>
              <label className="space-y-1"><span className={label}>{copy.fieldRecurrence}</span>
                <select className={field} value={recurrence} onChange={(event) => setRecurrence(event.target.value)}>
                  <option value="">{copy.recurrenceNone}</option>
                  {[6, 12, 24].map((months) => <option key={months} value={String(months)}>{fill(copy.recurrenceMonths, { n: months })}</option>)}
                </select>
              </label>
              <label className="space-y-1"><span className={label}>{copy.fieldPass}</span>
                <select className={field} value={passPercent} onChange={(event) => setPassPercent(Number(event.target.value))}>
                  {[60, 70, 80, 90, 100].map((value) => <option key={value} value={value}>{value}%</option>)}
                </select>
              </label>
            </>
          ) : null}
          <label className="space-y-1"><span className={label}>{copy.fieldSourceLanguage}</span>
            <select className={field} value={sourceLanguage} onChange={(event) => setSourceLanguage(event.target.value as TrainingLanguage)}>
              {TRAINING_LANGUAGES.map((value) => <option key={value} value={value}>{copy.languages[value]}</option>)}
            </select>
          </label>
        </div>
        <label className="block space-y-1"><span className={label}>{copy.fieldBody}</span>
          <textarea className={cn(area, "min-h-48")} value={body} onChange={(event) => setBody(event.target.value)} maxLength={40000} required />
          <span className="text-xs text-slate-500">{copy.bodyHint}</span>
        </label>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">{copy.quiz}</h3>
          <p className="text-xs text-slate-500">{readConfirm ? copy.quizOptionalHint : copy.quizHint}</p>
          <QuizEditor copy={copy} quiz={quiz} onChange={setQuiz} showCorrect allowEmpty={readConfirm} />
        </div>
        <p className="text-xs text-slate-500">{copy.legalNote}</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel}>{copy.cancel}</Button>
          <Button type="submit" disabled={pending || !organizationId}>{mode === "create" ? copy.create : copy.save}</Button>
        </div>
      </form>
    </DeskCard>
  )
}

function TrainingDetail({ copy, locale, id, cases, aiEnabled, onBack, onNewVersion, onError, onNotice }: {
  copy: TrainingStaffCopy
  locale: string
  id: string
  cases: SiteCase[]
  aiEnabled: boolean
  onBack: () => void
  onNewVersion: () => void
  onError: (message: string | null) => void
  onNotice: (message: string | null) => void
}) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [editing, setEditing] = useState<TrainingLanguage | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [dueDate, setDueDate] = useState("")
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric" }), [locale])

  const reload = useCallback(async () => {
    const response = await fetch(`/api/horizon/welcome-desk/trainings/${id}`, { cache: "no-store" }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as Detail & { code?: string }
    if (!response?.ok) {
      onError(errorText(copy, data?.code))
      return
    }
    setDetail(data)
  }, [copy, id, onError])

  useEffect(() => { void reload() }, [reload])

  async function act(key: string, body: Record<string, unknown>, success?: (data: Record<string, unknown>) => void) {
    setPending(key)
    onError(null)
    onNotice(null)
    const result = await postJson(`/api/horizon/welcome-desk/trainings/${id}`, body)
    setPending(null)
    if (!result.ok) {
      onError(errorText(copy, result.data.code as string | undefined))
      return
    }
    success?.(result.data)
    await reload()
  }

  if (!detail) return <DeskCard><DeskEmpty>…</DeskEmpty></DeskCard>
  const { training, version, translations, assignments, canApprove } = detail
  const frozen = assignments.some((assignment) => assignment.version === version.version)
  const sourceRow = translations.find((row) => row.language === version.sourceLanguage)
  const approvedLanguages = new Set(translations.filter((row) => row.status === "approved").map((row) => row.language))
  const orgCases = cases.filter((item) => item.organizationId === training.organizationId)
  const currentAssignments = assignments.filter((assignment) => assignment.version === version.version)
  const openCaseIds = new Set(currentAssignments.filter((assignment) => assignment.status === "open").map((assignment) => assignment.caseId))
  const detectedMismatch = version.detectedLanguage && version.detectedLanguage !== version.sourceLanguage

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 mb-1"><ArrowLeft className="size-4" aria-hidden="true" />{copy.back}</Button>
          <h2 className="truncate text-lg font-semibold text-slate-900">{training.title}</h2>
          <p className="text-xs text-slate-500">{copy.topics[training.topic]} · {copy.legalBases[training.legalBasis]} · {fill(copy.version, { n: version.version })}{training.recurrenceMonths ? ` · ${fill(copy.recurrenceMonths, { n: training.recurrenceMonths })}` : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DeskStatusBadge tone={statusTone[training.status]}>{copy.status[training.status]}</DeskStatusBadge>
          {training.status === "draft" ? (
            <Button size="sm" disabled={pending !== null || sourceRow?.status !== "approved"} title={sourceRow?.status !== "approved" ? copy.publishHint : undefined} onClick={() => void act("publish", { action: "publish" })}>{copy.publish}</Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={onNewVersion}>{copy.newVersion}</Button>
          <a href={`/api/horizon/welcome-desk/trainings/${id}/evidence`} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Download className="size-4" aria-hidden="true" />{copy.exportCsv}
          </a>
          {training.status === "published" ? <Button size="sm" variant="ghost" onClick={() => void act("archive", { action: "archive" })}>{copy.archive}</Button> : null}
        </div>
      </div>

      {detectedMismatch ? <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{fill(copy.detectedMismatch, { lang: copy.languages[version.sourceLanguage] })}</p> : null}

      <DeskCard>
        <DeskSectionHeader title={copy.languagesTitle} />
        <ul className="divide-y divide-slate-100">
          {TRAINING_LANGUAGES.map((language) => {
            const row = translations.find((translation) => translation.language === language)
            const isSource = language === version.sourceLanguage
            return (
              <li key={language} className="space-y-3 px-4 py-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <Languages className="size-4 text-slate-400" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-900">{copy.languages[language]}</span>
                    <DeskStatusBadge tone={row?.status === "approved" ? "success" : row ? "warning" : "neutral"}>
                      {row ? copy.translationStatus[row.status] : copy.translationStatus.missing}
                    </DeskStatusBadge>
                    {row ? <DeskStatusBadge tone={row.origin === "ai_draft" ? "info" : "neutral"}>{copy.origin[row.origin]}</DeskStatusBadge> : null}
                    {row?.approvedAt ? <span className="text-xs text-slate-500">{fill(copy.approvedAt, { date: dateFormat.format(new Date(row.approvedAt)) })}</span> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!isSource && aiEnabled && !(frozen && row?.status === "approved") ? (
                      <Button size="sm" variant="outline" disabled={pending !== null} onClick={() => void act(`ai-${language}`, { action: "draft_translation", language }, () => setEditing(language))}>
                        <Sparkles className="size-4" aria-hidden="true" />{pending === `ai-${language}` ? copy.aiDrafting : copy.aiDraft}
                      </Button>
                    ) : null}
                    {!(frozen && row?.status === "approved") ? (
                      <Button size="sm" variant="outline" onClick={() => setEditing(editing === language ? null : language)}>{copy.edit}</Button>
                    ) : null}
                    {row && row.status === "draft" ? (
                      <Button size="sm" disabled={!canApprove || pending !== null} title={canApprove ? undefined : copy.onlyAdmins} onClick={() => void act(`approve-${language}`, { action: "approve", language })}>
                        <CheckCircle2 className="size-4" aria-hidden="true" />{copy.approve}
                      </Button>
                    ) : null}
                  </div>
                </div>
                {row?.origin === "ai_draft" && row.status === "draft" ? <p className="text-xs text-sky-700">{copy.aiNotice}</p> : null}
                {!isSource && !aiEnabled && !row ? <p className="text-xs text-slate-500">{copy.aiOff}</p> : null}
                {editing === language ? (
                  <TranslationEditor
                    copy={copy}
                    source={version}
                    initial={row ?? null}
                    pending={pending === `save-${language}`}
                    onCancel={() => setEditing(null)}
                    onSave={(value) => void act(`save-${language}`, { action: "save_translation", language, origin: row?.origin === "ai_draft" ? "ai_draft" : "manual", ...value }, () => setEditing(null))}
                  />
                ) : null}
              </li>
            )
          })}
        </ul>
        {frozen ? <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">{copy.frozen}</p> : null}
      </DeskCard>

      {training.status === "published" ? (
        <DeskCard>
          <DeskSectionHeader title={copy.assignTitle} />
          <div className="space-y-3 p-4">
            <p className="text-xs text-slate-500">{copy.assignHint}</p>
            {orgCases.length === 0 ? <p className="text-sm text-slate-500">{copy.noWorkers}</p> : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {orgCases.map((item) => {
                  const language = (item.language === "ro" || item.language === "de" ? item.language : "bg") as TrainingLanguage
                  const missing = !approvedLanguages.has(language)
                  const alreadyOpen = openCaseIds.has(item.id)
                  return (
                    <li key={item.id}>
                      <label className={cn("flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm", (missing || alreadyOpen) && "opacity-60")}>
                        <input
                          type="checkbox"
                          disabled={missing || alreadyOpen}
                          checked={selected.includes(item.id)}
                          onChange={(event) => setSelected(event.target.checked ? [...selected, item.id] : selected.filter((value) => value !== item.id))}
                        />
                        <span className="min-w-0 flex-1 truncate">{displayName(item.title)}</span>
                        <DeskStatusBadge tone={missing ? "warning" : "neutral"}>{language.toUpperCase()}</DeskStatusBadge>
                        {missing ? <span className="sr-only">{fill(copy.needsLanguage, { lang: copy.languages[language] })}</span> : null}
                        {alreadyOpen ? <DeskStatusBadge tone="info">{copy.open}</DeskStatusBadge> : null}
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="space-y-1"><span className={label}>{copy.dueDate}</span>
                <input type="date" className={field} value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
              </label>
              <Button
                disabled={selected.length === 0 || pending !== null}
                onClick={() => void act("assign", { action: "assign", caseIds: selected, dueDate: dueDate || null }, (data) => {
                  const outcomes = (data.outcomes ?? []) as Array<{ result: string }>
                  const assigned = outcomes.filter((outcome) => outcome.result === "assigned").length
                  const skipped = outcomes.length - assigned
                  onNotice([fill(copy.assignedResult, { n: assigned }), skipped > 0 ? fill(copy.skippedResult, { n: skipped }) : ""].filter(Boolean).join(" · "))
                  setSelected([])
                })}
              >
                {copy.assign} {selected.length > 0 ? `(${selected.length})` : ""}
              </Button>
            </div>
          </div>
        </DeskCard>
      ) : null}

      <DeskCard>
        <DeskSectionHeader title={copy.progressTitle} count={currentAssignments.length} />
        <dl className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-5">
          {([
            [copy.total, training.summary.total, "text-slate-900"],
            [copy.passed, training.summary.passed, "text-emerald-700"],
            [copy.open, training.summary.open, "text-amber-700"],
            [copy.failed, training.summary.failed, "text-red-700"],
            [copy.overdue, training.summary.overdue, "text-red-700"],
          ] as const).map(([name, value, tone]) => (
            <div key={name} className="rounded-lg border border-slate-200 px-3 py-2">
              <dt className="text-xs text-slate-500">{name}</dt>
              <dd className={cn("text-xl font-semibold tabular-nums", tone)}>{value}</dd>
            </div>
          ))}
        </dl>
        {assignments.length > 0 ? (
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">{copy.worker}</th>
                  <th className="px-2 py-2 font-medium">{copy.language}</th>
                  <th className="px-2 py-2 font-medium">{fill(copy.version, { n: "" }).trim()}</th>
                  <th className="px-2 py-2 font-medium">{copy.result}</th>
                  <th className="px-2 py-2 font-medium">{copy.attempts}</th>
                  <th className="px-2 py-2 font-medium">{copy.dueDate}</th>
                  <th className="px-4 py-2 font-medium">{copy.completed}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((assignment) => (
                  <tr key={assignment.id}>
                    <td className="px-4 py-2 font-medium text-slate-900">{assignment.worker}</td>
                    <td className="px-2 py-2 uppercase text-slate-600">{assignment.language}</td>
                    <td className="px-2 py-2 tabular-nums text-slate-600">{assignment.version}</td>
                    <td className="px-2 py-2">
                      <DeskStatusBadge tone={assignmentTone[assignment.status]}>
                        {assignment.status === "passed" ? copy.passed : assignment.status === "failed" ? copy.failed : copy.open}
                        {assignment.scorePercent !== null ? ` · ${assignment.scorePercent}%` : ""}
                      </DeskStatusBadge>
                    </td>
                    <td className="px-2 py-2 tabular-nums text-slate-600">{assignment.attempts}</td>
                    <td className="px-2 py-2 tabular-nums text-slate-600">{assignment.dueDate ? dateFormat.format(new Date(`${assignment.dueDate}T00:00:00Z`)) : "—"}</td>
                    <td className="px-4 py-2 tabular-nums text-slate-600">{assignment.completedAt ? dateFormat.format(new Date(assignment.completedAt)) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </DeskCard>

      <p className="text-xs text-slate-500">{copy.legalNote}</p>
    </div>
  )
}

function TranslationEditor({ copy, source, initial, pending, onCancel, onSave }: {
  copy: TrainingStaffCopy
  source: Detail["version"]
  initial: Detail["translations"][number] | null
  pending: boolean
  onCancel: () => void
  onSave: (value: { title: string; body: string; quiz: PublicQuizQuestion[] }) => void
}) {
  // Without a translation yet, start from the source shape so question and option counts match.
  const startQuiz = initial && initial.quiz.length === source.quiz.length ? initial.quiz : source.quiz
  const [title, setTitle] = useState(initial?.title ?? source.title)
  const [body, setBody] = useState(initial?.body ?? source.body)
  const [quiz, setQuiz] = useState<QuizDraft[]>(startQuiz.map((question) => ({ question: question.question, options: [...question.options], correct: 0 })))

  return (
    <form
      className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        onSave({ title, body, quiz: quiz.map(({ question, options }) => ({ question, options })) })
      }}
    >
      <details className="rounded-lg bg-white p-3 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-slate-600">{copy.origin.source}</summary>
        <p className="mt-2 whitespace-pre-wrap text-slate-700">{source.body}</p>
      </details>
      <label className="block space-y-1"><span className={label}>{copy.fieldTitle}</span>
        <input className={field} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required />
      </label>
      <label className="block space-y-1"><span className={label}>{copy.fieldBody}</span>
        <textarea className={cn(area, "min-h-40")} value={body} onChange={(event) => setBody(event.target.value)} maxLength={60000} required />
      </label>
      <QuizEditor copy={copy} quiz={quiz} onChange={setQuiz} fixedShape showCorrect={false} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>{copy.cancel}</Button>
        <Button type="submit" disabled={pending}>{copy.save}</Button>
      </div>
    </form>
  )
}
