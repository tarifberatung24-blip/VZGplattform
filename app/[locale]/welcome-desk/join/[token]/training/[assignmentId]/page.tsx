import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { WorkerTrainingQuiz } from "@/components/welcome-desk/worker-training-quiz"
import { isLocale } from "@/lib/i18n/dictionaries"
import { openInvite } from "@/lib/welcome-desk/invite-upload"
import { workerCopy } from "@/lib/welcome-desk/pilot-copy"
import { fill, trainingWorkerCopy } from "@/lib/welcome-desk/training-copy"
import { isUuid, isTrainingLanguage } from "@/lib/welcome-desk/training"
import { getWorkerTraining } from "@/lib/welcome-desk/training-server"

export const dynamic = "force-dynamic"

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" }

/**
 * One training on the worker's phone: the approved text in the worker's
 * language, then a read confirmation and the quiz. Access is the invite token,
 * resolved server-side to one case; the assignment must belong to that case.
 */
export default async function WorkerTrainingPage({ params }: { params: Promise<{ locale: string; token: string; assignmentId: string }> }) {
  const { locale: raw, token, assignmentId } = await params
  const locale = isLocale(raw) ? raw : "bg"
  const fallback = locale === "de" ? workerCopy.de : workerCopy.bg
  const invite = isUuid(assignmentId) ? await openInvite(token) : null
  const training = invite ? await getWorkerTraining(invite.caseId, invite.ownerId, assignmentId) : null
  if (!invite || !training) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4">
        <p role="alert" className="text-sm text-destructive">{fallback.missing}</p>
      </main>
    )
  }
  const language = isTrainingLanguage(training.language) ? training.language : invite.language
  const copy = trainingWorkerCopy[language]
  const backHref = `/${locale}/welcome-desk/join/${encodeURIComponent(token)}`
  return (
    <main lang={language} className="mx-auto min-h-screen w-full max-w-md space-y-4 bg-[#F8FAFC] px-4 py-6">
      <Link href={backHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-slate-700">
        <ArrowLeft className="size-4" aria-hidden="true" />{copy.back}
      </Link>
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{training.title}</h1>
        <p className="text-xs text-slate-500">{fill(copy.version, { n: training.version })} · {language.toUpperCase()}</p>
      </header>
      <p className="text-sm text-slate-600">{copy.read}</p>
      <article className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-[15px] leading-relaxed text-slate-900">{training.body}</article>
      {training.status === "passed" ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          {fill(copy.passedResult, { score: training.scorePercent ?? 100 })}
        </p>
      ) : training.status === "failed" ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{copy.tooMany}</p>
      ) : (
        <WorkerTrainingQuiz token={token} assignmentId={training.assignmentId} language={language} quiz={training.quiz} passPercent={training.passPercent} backHref={backHref} />
      )}
    </main>
  )
}
