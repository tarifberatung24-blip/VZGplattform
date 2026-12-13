import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { WorkerTrainingQuiz } from "@/components/welcome-desk/worker-training-quiz"
import { fill, trainingWorkerCopy } from "@/lib/welcome-desk/training-copy"
import type { TrainingLanguage } from "@/lib/welcome-desk/training"
import { isTrainingLanguage } from "@/lib/welcome-desk/training"
import type { getWorkerTraining } from "@/lib/welcome-desk/training-server"

type WorkerTraining = NonNullable<Awaited<ReturnType<typeof getWorkerTraining>>>

/**
 * One training on the worker's phone: the approved text in the worker's
 * language, then a read confirmation and the quiz. Rendered inside the invite
 * page (`?tab=trainings&training=<id>`), because the locale proxy only allows
 * the bare invite path; the page resolves the token and the assignment.
 */
export function WorkerTrainingView({ training, token, fallbackLanguage, backHref }: {
  training: WorkerTraining
  token: string
  fallbackLanguage: TrainingLanguage
  backHref: string
}) {
  const language = isTrainingLanguage(training.language) ? training.language : fallbackLanguage
  const copy = trainingWorkerCopy[language]
  const readConfirm = training.readConfirm
  return (
    <div lang={language} className="space-y-4">
      <Link href={backHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-slate-700">
        <ArrowLeft className="size-4" aria-hidden="true" />{copy.back}
      </Link>
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">{training.title}</h2>
        <p className="text-xs text-slate-500">{fill(copy.version, { n: training.version })} · {language.toUpperCase()}</p>
      </header>
      <p className="text-sm text-slate-600">{readConfirm ? copy.rulesRead : copy.read}</p>
      <article className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-[15px] leading-relaxed text-slate-900">{training.body}</article>
      {training.status === "passed" ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          {readConfirm && training.quiz.length === 0 ? copy.rulesDone : fill(copy.passedResult, { score: training.scorePercent ?? 100 })}
        </p>
      ) : training.status === "failed" ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{copy.tooMany}</p>
      ) : (
        <WorkerTrainingQuiz token={token} assignmentId={training.assignmentId} language={language} quiz={training.quiz} passPercent={training.passPercent} backHref={backHref} readConfirm={readConfirm} />
      )}
    </div>
  )
}
