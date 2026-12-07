"use client"

import { useMemo, useState } from "react"
import { Check, ExternalLink, Loader2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import {
  REGULATED_SECTOR_PAPER_FORMS,
  isRegulatedCandidateSector,
  type CandidateDocumentKind,
} from "@/lib/welcome-desk/candidate-documents"
import type { Candidate, CandidateDocument, ManagerCopy } from "./types"

type UploadInput = {
  file: File
  documentKind: CandidateDocumentKind
  sourceProvenance: string
  paperSigned: boolean
}

type Props = {
  copy: ManagerCopy
  open: boolean
  candidate: Candidate | null
  documents: CandidateDocument[]
  loading: boolean
  pending: boolean
  onOpenChange(open: boolean): void
  onUpload(input: UploadInput): Promise<void>
  onVerify(documentId: string): Promise<void>
}

const DOC_KINDS: CandidateDocumentKind[] = [
  "cv",
  "identity",
  "qualification",
  "employment_evidence",
  "paper_signature",
  "other",
]

function kindLabel(copy: ManagerCopy, kind: CandidateDocumentKind): string {
  const map: Record<CandidateDocumentKind, string> = {
    cv: copy.documentKindCv,
    identity: copy.documentKindIdentity,
    qualification: copy.documentKindQualification,
    employment_evidence: copy.documentKindEmploymentEvidence,
    paper_signature: copy.documentKindPaperSignature,
    other: copy.documentKindOther,
  }
  return map[kind]
}



export function ManagerCandidateDocumentsDialog({
  copy,
  open,
  candidate,
  documents,
  loading,
  pending,
  onOpenChange,
  onUpload,
  onVerify,
}: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [documentKind, setDocumentKind] = useState<CandidateDocumentKind>("cv")
  const [paperForm, setPaperForm] = useState<string>(REGULATED_SECTOR_PAPER_FORMS[0].provenance)

  const regulated = useMemo(
    () => (candidate ? isRegulatedCandidateSector(candidate.role, candidate.site) : false),
    [candidate],
  )

  const sourceProvenance = documentKind === "paper_signature" ? paperForm : documentKind

  async function submit() {
    if (!file || pending) return
    await onUpload({
      file,
      documentKind,
      sourceProvenance,
      paperSigned: documentKind === "paper_signature",
    })
    setFile(null)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{copy.candidateDocuments}</DialogTitle>
          <DialogDescription>
            {candidate ? `${candidate.name} · ${candidate.role}` : ""}
          </DialogDescription>
        </DialogHeader>

        {regulated ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {copy.regulatedSectorNotice}
          </p>
        ) : null}

        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="candidate-doc-kind">{copy.documentKind}</Label>
              <select
                id="candidate-doc-kind"
                value={documentKind}
                onChange={(e) => setDocumentKind(e.target.value as CandidateDocumentKind)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {DOC_KINDS.map((kind) => (
                  <option key={kind} value={kind}>{kindLabel(copy, kind)}</option>
                ))}
              </select>
            </div>
            {documentKind === "paper_signature" ? (
              <div className="space-y-1.5">
                <Label htmlFor="candidate-paper-form">{copy.paperFormType}</Label>
                <select
                  id="candidate-paper-form"
                  value={paperForm}
                  onChange={(e) => setPaperForm(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value={REGULATED_SECTOR_PAPER_FORMS[0].provenance}>{copy.paperFormNachwg}</option>
                  <option value={REGULATED_SECTOR_PAPER_FORMS[1].provenance}>{copy.paperFormSchwarzArbG}</option>
                </select>
              </div>
            ) : null}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="candidate-doc-file">{copy.uploadDocument}</Label>
              <Input
                id="candidate-doc-file"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <Button type="button" onClick={() => void submit()} disabled={!file || pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              {pending ? copy.uploadingDocument : copy.uploadDocument}
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          {loading ? (
            <p className="text-sm text-slate-400">{copy.candidateDocumentsLoading}</p>
          ) : documents.length === 0 ? (
            <p className="text-sm text-slate-400">{copy.candidateDocumentsEmpty}</p>
          ) : (
            <ul className="space-y-2">
              {documents.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{doc.name ?? doc.storage_path.split("/").pop()}</p>
                    <p className="text-xs text-slate-500">
                      {kindLabel(copy, doc.document_kind)} · {doc.processing_status}
                      {doc.paper_signed ? " · paper" : ""}
                      {doc.human_verified_at ? ` · ${copy.verifiedDocument}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {doc.viewUrl ? (
                      <a href={doc.viewUrl} target="_blank" rel="noreferrer" className="inline-flex size-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-900">
                        <ExternalLink className="size-4" />
                      </a>
                    ) : null}
                    {!doc.human_verified_at && doc.processing_status !== "pending_upload" ? (
                      <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => void onVerify(doc.id)}>
                        <Check className="size-4" />
                        {copy.verifyDocument}
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

