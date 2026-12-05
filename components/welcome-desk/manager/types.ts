import type { ChecklistStatus } from "@/lib/welcome-desk/checklist"
import { siteCopy } from "@/lib/welcome-desk/pilot-copy"

export type { ChecklistStatus }

export type ManagerCopy = (typeof siteCopy)[keyof typeof siteCopy]

export type ManagerView = "overview" | "people" | "hiring" | "live"
export type ChecklistItem = { key: string; status: ChecklistStatus }
export type CandidateStage = "new" | "screening" | "offer" | "hired" | "onboarding"
export type PipelineStage = Exclude<CandidateStage, "onboarding">
export type WorkerLang = string
export type Pulse = "on_site" | "issue" | "done" | null

export type Candidate = {
  id: string
  organization_id: string
  name: string
  role: string
  site: string
  language: "bg" | "ro" | "de"
  contact: string
  stage: CandidateStage
}

export type LiveWorker = {
  caseId: string
  name: string
  site: string
  language: WorkerLang
  detected_lang?: WorkerLang | null
  statusTag: Pulse
  latestMessageAt: string | null
  latestSenderRole: "manager" | "worker" | null
  latestOriginalText: string | null
  latestTranslatedTextDe: string | null
}

export type LiveMessage = {
  id: string
  case_id: string
  sender_role: "manager" | "worker"
  status_tag: Pulse
  original_text: string
  original_lang: WorkerLang
  detected_lang?: WorkerLang | null
  translated_text_de: string
  translated_text_worker: string
  created_at: string
}

export type CandidateIntake = Pick<Candidate, "name" | "role" | "site" | "language" | "contact">

export type CaseDocument = {
  id: string
  name: string
  mime: string
  createdAt: string
  viewUrl: string
  downloadUrl: string
}

export type SiteCase = {
  id: string
  title: string
  institution: string | null
  organizationId: string | null
  language: string
  checklist: ChecklistItem[]
}

export type Org = { organizationId: string; role: string }

export const PIPELINE_STAGES: readonly PipelineStage[] = ["new", "screening", "offer", "hired"]

export const STATUS_CYCLE: readonly ChecklistStatus[] = ["todo", "in_progress", "done", "blocked", "not_applicable"]

export type CaseProgress = {
  applicable: number
  done: number
  blocked: number
  open: number
  percent: number
  complete: boolean
}

export function caseProgress(checklist: ChecklistItem[]): CaseProgress {
  const applicable = checklist.filter((step) => step.status !== "not_applicable").length
  const done = checklist.filter((step) => step.status === "done").length
  const blocked = checklist.filter((step) => step.status === "blocked").length
  const open = checklist.filter((step) => step.status === "todo" || step.status === "in_progress" || step.status === "blocked").length
  const percent = applicable === 0 ? 0 : Math.round((done / applicable) * 100)
  return { applicable, done, blocked, open, percent, complete: applicable > 0 && done === applicable }
}

export function displayName(title: string): string {
  const parts = title.split(" · ")
  return parts.length >= 2 ? (parts[1] ?? title) : title
}

export function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?"
}

/** The worker's detected language for a live worker/message (auto-detect). */
export function detectedLang(worker: Pick<LiveWorker, "language" | "detected_lang">): string {
  return (worker.detected_lang ?? worker.language ?? "de").toUpperCase()
}

export const PILL_STYLES: Record<ChecklistStatus, string> = {
  done: "bg-emerald-50 text-emerald-700",
  in_progress: "bg-sky-50 text-sky-700",
  todo: "bg-amber-50 text-amber-700",
  blocked: "bg-red-50 text-red-700",
  not_applicable: "bg-slate-100 text-slate-500",
}

export const PULSE_STYLES: Record<NonNullable<Pulse>, string> = {
  on_site: "bg-sky-50 text-sky-700",
  issue: "bg-amber-50 text-amber-700",
  done: "bg-emerald-50 text-emerald-700",
}

export function pulseLabel(status: Pulse, copy: ManagerCopy): string {
  if (status === "on_site") return copy.liveStatusOnSite
  if (status === "issue") return copy.liveStatusIssue
  if (status === "done") return copy.liveStatusDone
  return "—"
}
