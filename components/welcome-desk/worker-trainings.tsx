import Link from "next/link"
import { GraduationCap } from "lucide-react"
import { DeskStatusBadge, type DeskTone } from "@/components/ui/desk"
import { fill, trainingWorkerCopy } from "@/lib/welcome-desk/training-copy"
import type { TrainingLanguage } from "@/lib/welcome-desk/training"
import type { WorkerTrainingItem } from "@/lib/welcome-desk/training-server"

const tone: Record<WorkerTrainingItem["status"], DeskTone> = { open: "warning", passed: "success", failed: "danger" }

/** "My trainings" on the worker's invite page: open tasks first, in the worker's language. */
export function WorkerTrainings({ locale, token, language, items }: { locale: string; token: string; language: TrainingLanguage; items: WorkerTrainingItem[] }) {
  const copy = trainingWorkerCopy[language]
  const dateFormat = new Intl.DateTimeFormat(language === "de" ? "de-DE" : language === "ro" ? "ro-RO" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })
  const ordered = [...items].sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1))
  return (
    <section aria-labelledby="worker-trainings" className="rounded-xl border border-slate-200 bg-white">
      <h2 id="worker-trainings" className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
        <GraduationCap className="size-4 text-slate-500" aria-hidden="true" />
        {copy.title}
      </h2>
      {ordered.length === 0 ? <p className="px-4 py-4 text-sm text-slate-500">{copy.empty}</p> : (
        <ul className="divide-y divide-slate-100">
          {ordered.map((item) => (
            <li key={item.assignmentId}>
              <Link
                href={`/${locale}/welcome-desk/join/${encodeURIComponent(token)}?tab=trainings&training=${item.assignmentId}`}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 focus-visible:outline-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-900">{item.title}</span>
                  {item.dueDate && item.status !== "passed" ? <span className="block text-xs text-slate-500">{fill(copy.due, { date: dateFormat.format(new Date(`${item.dueDate}T00:00:00Z`)) })}</span> : null}
                </span>
                <DeskStatusBadge tone={tone[item.status]}>
                  {item.status === "passed" ? copy.passed : item.status === "failed" ? copy.failed : copy.open}
                </DeskStatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
