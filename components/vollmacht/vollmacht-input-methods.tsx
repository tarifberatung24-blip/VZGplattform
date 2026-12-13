"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DocumentScanner } from "@/components/scanner/document-scanner"
import { VollmachtWizard, type WizardData } from "@/components/vollmacht/vollmacht-wizard"
import { analysePage, mergeFieldPages, ScanAnalyseError } from "@/lib/scanner/extract-client"
import type { ExtractedField } from "@/lib/scanner/field-extraction"
import type { ProfilePrefill } from "@/lib/scanner/profile-prefill"
import { findProfileConflicts } from "@/lib/scanner/profile-conflicts"
import type { ScanPage } from "@/lib/scanner/session"
import { dataUrlToBlob } from "@/lib/scanner/data-url"
import type { ScannerCopy } from "@/lib/horizon/vollmacht/scanner-copy"

/**
 * The two ways to fill the Vollmacht: scan a document (camera) or enter it
 * manually (four-step wizard). This component owns the selector, the camera
 * overlay, the extracted-fields review and the wizard, and writes confirmed
 * values into the existing provider form by field name.
 *
 * It writes only to uncontrolled customer fields (name, address, identifiers).
 * `providerName` is a controlled field in the parent form, so it is shown as a
 * suggestion only and never written behind React's back.
 */

const EXTRACT_FIELD_TO_INPUT: Record<string, string> = {
  firstName: "firstName",
  lastName: "lastName",
  street: "street",
  postalCode: "postalCode",
  city: "city",
  customerNumber: "customerNumber",
  contractNumber: "contractNumber",
  meterNumber: "meterNumber",
  maloId: "maloId",
}

type Phase = "idle" | "scanning" | "review" | "wizard"

export type VollmachtInputMethodsProps = {
  copy: ScannerCopy
  profile: ProfilePrefill
  scopes: { value: string; label: string }[]
  formId: string
}

function setInputValue(formId: string, name: string, value: string) {
  const form = document.getElementById(formId) as HTMLFormElement | null
  const input = form?.elements.namedItem(name)
  if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) input.value = value
}

function applyFields(formId: string, fields: ExtractedField[]) {
  for (const field of fields) {
    if (!field.value) continue
    if (field.key === "address") {
      const [street, rest] = field.value.split(",").map((part) => part.trim())
      if (street) setInputValue(formId, "street", street)
      const match = rest?.match(/^(\d{4,5})\s+(.+)$/)
      if (match) {
        setInputValue(formId, "postalCode", match[1])
        setInputValue(formId, "city", match[2])
      }
      continue
    }
    const name = EXTRACT_FIELD_TO_INPUT[field.key]
    if (name) setInputValue(formId, name, field.value)
  }
}

async function dataUrlToFile(dataUrl: string, index: number): Promise<File> {
  // Decoded locally: the CSP blocks fetch() of a data: URL.
  const blob = dataUrlToBlob(dataUrl) ?? (await (await fetch(dataUrl)).blob())
  return new File([blob], `scan-page-${index + 1}.jpg`, { type: blob.type || "image/jpeg" })
}

export function VollmachtInputMethods({ copy, profile, scopes, formId }: VollmachtInputMethodsProps) {
  const [phase, setPhase] = useState<Phase>("idle")
  const [fields, setFields] = useState<ExtractedField[] | null>(null)
  const [analysing, setAnalysing] = useState(false)
  const [error, setError] = useState("")
  const [confirmed, setConfirmed] = useState(false)
  const [decisions, setDecisions] = useState<Record<string, string>>({})

  const startScan = () => {
    setError("")
    setFields(null)
    setConfirmed(false)
    setPhase("scanning")
  }

  const onScanComplete = async (pages: ScanPage[]) => {
    setPhase("review")
    setAnalysing(true)
    setError("")
    try {
      const perPage: ExtractedField[][] = []
      for (let index = 0; index < pages.length; index += 1) {
        const file = await dataUrlToFile(pages[index].dataUrl, index)
        const result = await analysePage(file)
        perPage.push(result.fields)
      }
      setFields(mergeFieldPages(perPage))
    } catch (cause) {
      setError(cause instanceof ScanAnalyseError ? copy.analyseFailed : copy.analyseFailed)
    } finally {
      setAnalysing(false)
    }
  }

  const conflicts = fields ? findProfileConflicts(profile, fields) : []
  const conflictFor = (key: "firstName" | "lastName") => conflicts.find((conflict) => conflict.key === key) ?? null

  const confirm = () => {
    if (!fields) return
    const resolved = fields.map((field) => {
      const decision = decisions[field.key]
      if (decision !== undefined) return { ...field, value: decision }
      return field
    })
    applyFields(formId, resolved)
    setConfirmed(true)
    setPhase("idle")
  }

  const onWizardComplete = (data: WizardData) => {
    setInputValue(formId, "firstName", data.firstName)
    setInputValue(formId, "lastName", data.lastName)
    setInputValue(formId, "street", data.street)
    setInputValue(formId, "postalCode", data.postalCode)
    setInputValue(formId, "city", data.city)
    setInputValue(formId, "customerEmail", data.email)
    setInputValue(formId, "birthDate", data.birthDate)
    setPhase("idle")
  }

  if (phase === "scanning") {
    return <DocumentScanner copy={copy} onComplete={(pages) => void onScanComplete(pages)} onClose={() => setPhase("idle")} />
  }

  return (
    <section className="space-y-4" aria-label={copy.selectorTitle}>
      <div className="grid gap-3 sm:grid-cols-2">
        {/* Scanner selector card: exactly the title and the description, nothing else. */}
        <button
          type="button"
          onClick={startScan}
          className="paper flex flex-col items-start gap-1 p-5 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="text-base font-semibold">{copy.selectorTitle}</span>
          <span className="text-sm text-muted-foreground">{copy.selectorDescription}</span>
        </button>
        <button
          type="button"
          onClick={() => setPhase(phase === "wizard" ? "idle" : "wizard")}
          className="paper flex flex-col items-start gap-1 p-5 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="text-base font-semibold">{copy.manualTitle}</span>
          <span className="text-sm text-muted-foreground">{copy.manualIntro}</span>
        </button>
      </div>

      {confirmed ? <p role="status" className="paper p-4 text-sm text-primary">{copy.confirmFields}</p> : null}

      {phase === "wizard" ? (
        <VollmachtWizard
          copy={copy}
          scopes={scopes}
          initialData={
            profile.firstName || profile.lastName || profile.email
              ? {
                  subject: "me",
                  firstName: profile.firstName,
                  lastName: profile.lastName,
                  street: profile.street,
                  postalCode: profile.postalCode,
                  city: profile.city,
                  email: profile.email,
                  birthDate: profile.birthDate,
                  scopes: [],
                }
              : undefined
          }
          onComplete={onWizardComplete}
        />
      ) : null}

      {phase === "review" ? (
        <div className="paper space-y-4 p-5">
          <div>
            <h3 className="text-lg font-semibold">{copy.extractedTitle}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{copy.extractedHint}</p>
          </div>

          {analysing ? <p className="text-sm text-muted-foreground">{copy.analysing}</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

          {fields && !analysing ? (
            <>
              <dl className="space-y-3">
                {fields.map((field) => {
                  const conflict = field.key === "firstName" || field.key === "lastName" ? conflictFor(field.key) : null
                  const decision = decisions[field.key]
                  return (
                    <div key={field.key} className="rounded-md border border-border p-3 text-sm">
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="font-medium">{field.key}</dt>
                        <dd className={field.value ? "" : "text-muted-foreground"}>
                          {decision ?? field.value ?? copy.missingValue}
                        </dd>
                      </div>
                      {field.value && field.evidence ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {copy.evidenceLabel}: <span className="break-words">{field.evidence}</span>
                          {field.page ? ` · S. ${field.page}` : ""}
                        </p>
                      ) : null}
                      {conflict ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-amber-700 dark:text-amber-300">{copy.conflictTitle}: {conflict.profile}</span>
                          <Button type="button" size="sm" variant="outline" onClick={() => setDecisions((d) => ({ ...d, [field.key]: conflict.profile }))}>
                            {copy.conflictKeepProfile}
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => setDecisions((d) => ({ ...d, [field.key]: conflict.extracted }))}>
                            {copy.conflictUseDocument}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </dl>
              <div className="flex items-center gap-3">
                <Button type="button" onClick={confirm}>{copy.confirmFields}</Button>
                <Button type="button" variant="ghost" onClick={() => setPhase("idle")}>{copy.cancel}</Button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
