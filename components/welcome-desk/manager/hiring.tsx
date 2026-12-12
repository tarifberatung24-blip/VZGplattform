"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  PIPELINE_STAGES,
  initialsOf,
  type Candidate,
  type ManagerCopy,
  type PipelineStage,
} from "./types"

export function ManagerHiring({
  copy,
  candidates,
  loading,
  copiedId,
  pendingCandidateId,
  onOpenCsvImport,
  onDownloadCsvTemplate,
  onChangeStage,
  onMoveToOnboarding,
  onOpenDocuments,
}: {
  copy: ManagerCopy
  candidates: Candidate[]
  loading: boolean
  copiedId: string | null
  pendingCandidateId: string | null
  onOpenCsvImport: () => void
  onDownloadCsvTemplate: () => void
  onChangeStage: (candidateId: string, stage: PipelineStage) => void
  onMoveToOnboarding: (candidate: Candidate) => void
  onOpenDocuments: (candidate: Candidate) => void
}) {
  const stageLabels = {
    new: copy.candidateNew,
    screening: copy.candidateScreening,
    offer: copy.candidateOffer,
    hired: copy.candidateHired,
  } satisfies Record<PipelineStage, string>

  const actions = (
    <div className="mb-4 flex flex-wrap justify-end gap-2">
      <Button type="button" onClick={onOpenCsvImport} className="bg-[#111827] text-white hover:bg-[#1f2937]">
        {copy.csvImportButton}
      </Button>
      <Button type="button" variant="outline" onClick={onDownloadCsvTemplate}>
        {copy.csvTemplateDownload}
      </Button>
    </div>
  )

  if (loading) return <>{actions}<p className="text-sm text-slate-400">{copy.loadingCandidates}</p></>

  const active = candidates.filter((candidate) => candidate.stage !== "onboarding")
  if (active.length === 0) {
    return (
      <>
        {actions}
        <p className="rounded-xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          {copy.hiringEmpty}
        </p>
      </>
    )
  }

  return (
    <>
      {actions}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PIPELINE_STAGES.map((stage) => {
          const inStage = active.filter((candidate) => candidate.stage === stage)
          return (
            <section key={stage} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-slate-900">{stageLabels[stage]}</h2>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold tabular-nums text-slate-600 ring-1 ring-slate-200">
                  {inStage.length}
                </span>
              </div>
              <div className="space-y-3">
                {inStage.map((candidate) => (
                  <article key={candidate.id} className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex items-start gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#111827] text-xs font-semibold text-white">
                        {initialsOf(candidate.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold text-slate-900">{candidate.name}</h3>
                        <p className="truncate text-xs text-slate-500">{candidate.role}</p>
                      </div>
                      <span className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                        {candidate.language.toUpperCase()}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{candidate.site}</span>
                      <span className="truncate text-xs text-slate-400">{candidate.contact}</span>
                    </div>
                    <label className="sr-only" htmlFor={`candidate-stage-${candidate.id}`}>{copy.candidateStage}</label>
                    <select
                      id={`candidate-stage-${candidate.id}`}
                      value={candidate.stage}
                      onChange={(event) => onChangeStage(candidate.id, event.target.value as PipelineStage)}
                      className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-slate-300"
                    >
                      {PIPELINE_STAGES.map((option) => (
                        <option key={option} value={option}>{stageLabels[option]}</option>
                      ))}
                    </select>
                    <div className="mt-2 grid gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenDocuments(candidate)}
                        className="w-full border-slate-200 text-slate-700"
                      >
                        {copy.candidateDocuments}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onMoveToOnboarding(candidate)}
                        disabled={pendingCandidateId === candidate.id}
                        className={cn("w-full bg-[#111827] text-white hover:bg-[#1f2937]")}
                      >
                        {pendingCandidateId === candidate.id
                          ? copy.movingToOnboarding
                          : copiedId === candidate.id
                            ? copy.copied
                            : copy.moveToOnboarding}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}
