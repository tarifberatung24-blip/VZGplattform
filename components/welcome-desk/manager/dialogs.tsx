"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { CandidateIntake, ManagerCopy, Org } from "./types"

const SELECT =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-300"

type CsvImportResult = Promise<string | null>

export function ManagerEmployeeDialog({
  copy,
  open,
  pending,
  name,
  employer,
  language,
  organizationId,
  orgs,
  onOpenChange,
  onName,
  onEmployer,
  onLanguage,
  onOrganization,
  onSubmit,
}: {
  copy: ManagerCopy
  open: boolean
  pending: boolean
  name: string
  employer: string
  language: "bg" | "de" | "ro"
  organizationId: string
  orgs: Org[]
  onOpenChange: (open: boolean) => void
  onName: (value: string) => void
  onEmployer: (value: string) => void
  onLanguage: (value: "bg" | "de" | "ro") => void
  onOrganization: (value: string) => void
  onSubmit: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.dialogTitle}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="horizon-manager-name">{copy.name}</Label>
            <Input id="horizon-manager-name" value={name} onChange={(event) => onName(event.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-manager-site">{copy.site}</Label>
            <Input id="horizon-manager-site" value={employer} onChange={(event) => onEmployer(event.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-manager-language">{copy.language}</Label>
            <select
              id="horizon-manager-language"
              value={language}
              onChange={(event) => onLanguage(event.target.value as "bg" | "de" | "ro")}
              className={SELECT}
            >
              <option value="bg">BG</option>
              <option value="ro">RO</option>
              <option value="de">DE</option>
            </select>
          </div>
          {orgs.length > 1 ? (
            <div className="space-y-1.5">
              <Label htmlFor="horizon-manager-org">{copy.organization}</Label>
              <select
                id="horizon-manager-org"
                value={organizationId}
                onChange={(event) => onOrganization(event.target.value)}
                className={SELECT}
              >
                <option value="" />
                {orgs.map((org) => (
                  <option key={org.organizationId} value={org.organizationId}>
                    {org.organizationId}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="bg-[#111827] text-white hover:bg-[#1f2937]">
              {pending ? copy.creating : copy.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ManagerCandidateDialog({
  copy,
  open,
  pending,
  form,
  organizationId,
  orgs,
  onOpenChange,
  onFormChange,
  onOrganization,
  onSubmit,
}: {
  copy: ManagerCopy
  open: boolean
  pending: boolean
  form: CandidateIntake
  organizationId: string
  orgs: Org[]
  onOpenChange: (open: boolean) => void
  onFormChange: (field: keyof CandidateIntake, value: string) => void
  onOrganization: (value: string) => void
  onSubmit: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.candidateDialogTitle}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="horizon-candidate-name">{copy.candidateName}</Label>
            <Input id="horizon-candidate-name" value={form.name} onChange={(event) => onFormChange("name", event.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-candidate-role">{copy.candidateRole}</Label>
            <Input id="horizon-candidate-role" value={form.role} onChange={(event) => onFormChange("role", event.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-candidate-site">{copy.candidateSite}</Label>
            <Input id="horizon-candidate-site" value={form.site} onChange={(event) => onFormChange("site", event.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-candidate-language">{copy.language}</Label>
            <select
              id="horizon-candidate-language"
              value={form.language}
              onChange={(event) => onFormChange("language", event.target.value)}
              className={SELECT}
            >
              <option value="bg">BG</option>
              <option value="ro">RO</option>
              <option value="de">DE</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-candidate-contact">{copy.candidateContact}</Label>
            <Input id="horizon-candidate-contact" value={form.contact} onChange={(event) => onFormChange("contact", event.target.value)} required />
          </div>
          {orgs.length > 1 ? (
            <div className="space-y-1.5">
              <Label htmlFor="horizon-candidate-org">{copy.organization}</Label>
              <select
                id="horizon-candidate-org"
                value={organizationId}
                onChange={(event) => onOrganization(event.target.value)}
                className={SELECT}
                required
              >
                <option value="" />
                {orgs.map((org) => (
                  <option key={org.organizationId} value={org.organizationId}>
                    {org.organizationId}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="bg-[#111827] text-white hover:bg-[#1f2937]">
              {pending ? copy.candidateCreating : copy.candidateCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ManagerCsvImportDialog({
  copy,
  open,
  pending,
  organizationId,
  orgs,
  onOpenChange,
  onOrganization,
  onImport,
}: {
  copy: ManagerCopy
  open: boolean
  pending: boolean
  organizationId: string
  orgs: Org[]
  onOpenChange: (open: boolean) => void
  onOrganization: (value: string) => void
  onImport: (file: File) => CsvImportResult
}) {
  const [file, setFile] = useState<File | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  function changeOpen(nextOpen: boolean) {
    if (!nextOpen) {
      setFile(null)
      setMessage(null)
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{copy.csvImportTitle}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!file || pending) return
            void onImport(file).then(setMessage)
          }}
        >
          <p id="horizon-csv-import-help" className="text-sm text-slate-600">{copy.csvImportDescription}</p>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-csv-import-file">{copy.csvImportFile}</Label>
            <Input
              id="horizon-csv-import-file"
              type="file"
              accept=".csv,text/csv"
              aria-describedby="horizon-csv-import-help"
              onChange={(event) => {
                setFile(event.currentTarget.files?.[0] ?? null)
                setMessage(null)
              }}
            />
          </div>
          {orgs.length > 1 ? (
            <div className="space-y-1.5">
              <Label htmlFor="horizon-csv-import-org">{copy.organization}</Label>
              <select
                id="horizon-csv-import-org"
                value={organizationId}
                onChange={(event) => onOrganization(event.target.value)}
                className={SELECT}
                required
              >
                <option value="" />
                {orgs.map((org) => (
                  <option key={org.organizationId} value={org.organizationId}>{org.organizationId}</option>
                ))}
              </select>
            </div>
          ) : null}
          {message ? <p role="status" className="text-sm text-slate-700">{message}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => changeOpen(false)} disabled={pending}>
              {copy.close}
            </Button>
            <Button
              type="submit"
              disabled={pending || !file || (orgs.length > 1 && !organizationId)}
              className="bg-[#111827] text-white hover:bg-[#1f2937]"
            >
              {pending ? copy.csvImporting : copy.csvImportSubmit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
