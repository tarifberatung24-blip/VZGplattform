"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { fill, trainingWorkerCopy } from "@/lib/welcome-desk/training-copy"
import type { PublicQuizQuestion, TrainingLanguage } from "@/lib/welcome-desk/training"

type Result = { passed: boolean; scorePercent: number; wrong: number[]; nextDueDate: string | null }

/**
 * Read, confirm, answer. The server scores; the answer key never reaches the
 * phone. Company rules (`readConfirm`, usually no quiz) are a read confirmation.
 */
export function WorkerTrainingQuiz({ token, assignmentId, language, quiz, passPercent, backHref, readConfirm = false }: {
  token: string
  assignmentId: string
  language: TrainingLanguage
  quiz: PublicQuizQuestion[]
  passPercent: number
  backHref: string
  readConfirm?: boolean
}) {
  const copy = trainingWorkerCopy[language]
  const [answers, setAnswers] = useState<Array<number | null>>(quiz.map(() => null))
  const [confirmed, setConfirmed] = useState(false)
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)
  const complete = confirmed && answers.every((answer) => answer !== null)
  const dateFormat = new Intl.DateTimeFormat(language === "de" ? "de-DE" : language === "ro" ? "ro-RO" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })

  async function submit() {
    setPending(true)
    setError(null)
    const response = await fetch(`/api/horizon/welcome-desk/worker-trainings/${assignmentId}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-welcome-desk-invite": token },
      body: JSON.stringify({ answers, confirmedRead: confirmed }),
    }).catch(() => null)
    const data = (await response?.json().catch(() => ({}))) as Result & { code?: string }
    setPending(false)
    if (!response?.ok) {
      setError(data?.code === "TOO_MANY_ATTEMPTS" ? copy.tooMany : copy.error)
      return
    }
    setResult(data)
  }

  if (result) {
    return (
      <div role="status" className={cn("space-y-3 rounded-xl border p-4", result.passed ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50")}>
        <p className="flex items-center gap-2 text-base font-semibold text-slate-900">
          {result.passed ? <CheckCircle2 className="size-5 text-emerald-700" aria-hidden="true" /> : <XCircle className="size-5 text-amber-700" aria-hidden="true" />}
          {result.passed ? (readConfirm && quiz.length === 0 ? copy.rulesDone : fill(copy.passedResult, { score: result.scorePercent })) : fill(copy.failedResult, { score: result.scorePercent, pass: passPercent })}
        </p>
        {!result.passed && result.wrong.length > 0 ? <p className="text-sm text-slate-700">{fill(copy.wrong, { list: result.wrong.map((index) => index + 1).join(", ") })}</p> : null}
        {result.nextDueDate ? <p className="text-sm text-slate-700">{fill(copy.nextDue, { date: dateFormat.format(new Date(`${result.nextDueDate}T00:00:00Z`)) })}</p> : null}
        <div className="flex flex-col gap-2 sm:flex-row">
          {!result.passed ? (
            <Button className="min-h-11" onClick={() => { setResult(null); setAnswers(quiz.map(() => null)); window.scrollTo({ top: 0 }) }}>{copy.retry}</Button>
          ) : null}
          <Link href={backHref} className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800">{readConfirm ? copy.rulesBack : copy.back}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <label className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-900">
        <input type="checkbox" className="mt-0.5 size-5" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        {readConfirm ? copy.rulesConfirm : copy.confirm}
      </label>
      {quiz.length === 0 ? null : <section aria-labelledby="quiz-title" className="space-y-3">
        <h2 id="quiz-title" className="text-base font-semibold text-slate-900">{copy.quiz}</h2>
        {quiz.map((question, index) => (
          <fieldset key={index} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <legend className="px-1 text-sm font-semibold text-slate-900">{index + 1}. {question.question}</legend>
            {question.options.map((option, optionIndex) => (
              <label key={optionIndex} className={cn("flex min-h-11 items-center gap-3 rounded-lg border px-3 text-sm", answers[index] === optionIndex ? "border-slate-900 bg-slate-50" : "border-slate-200")}>
                <input
                  type="radio"
                  name={`q-${index}`}
                  className="size-4"
                  checked={answers[index] === optionIndex}
                  onChange={() => setAnswers(answers.map((value, i) => (i === index ? optionIndex : value)))}
                />
                {option}
              </label>
            ))}
          </fieldset>
        ))}
      </section>}
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      <Button className="min-h-11 w-full" disabled={!complete || pending} onClick={() => void submit()}>{readConfirm ? copy.rulesSubmit : copy.submit}</Button>
    </div>
  )
}
