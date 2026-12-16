"use client"

import { useRef, useState } from "react"

import { Badge, GlassCard, PillButton } from "@/components/ui/desk"
import { useLanguage } from "@/lib/i18n/language-context"
import { analysePage, mergeFieldPages } from "@/lib/scanner/extract-client"
import type { ExtractedField } from "@/lib/scanner/field-extraction"
import { initialCostReductionState, type CostReductionState } from "@/lib/horizon/cost-reduction/state"
import {
  DOCUMENT_OPTIONS,
  ENERGY_OPTIONS,
  STEP3_FIELD_MAP,
  applySavedContractPrefill,
  applyScannerPrefill,
  canSubmitCostReduction,
  hasScannerPrefill,
  initialCostReductionForm,
  missingCostFields,
  nextCostStep,
  previousCostStep,
  scannerPrefillFromFields,
  submitCostReductionForm,
  updateCostReductionForm,
  type CostProfilePrefill,
  type CostReductionForm,
  type CostReductionStep,
  type SavedContractPrefill,
  type ScannerPrefill,
} from "@/lib/chat/cost-reduction-flow"

const inputClass = "min-h-11 w-full rounded-2xl border border-white/60 bg-white/70 px-3 py-2 text-sm text-[color:var(--text)] placeholder:text-[color:var(--text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"

const SCANNER_FIELDS = [
  "provider",
  "address",
  "customerNumber",
  "contractNumber",
  "meterNumber",
  "maloId",
  "postcode",
] as const

const PURPOSES = ["tariff_check", "bill_help", "urgent_support"] as const

export function CostReductionCard({
  profile = null,
  savedContract = null,
  onCaseId,
  initialStep = 1,
}: {
  profile?: CostProfilePrefill | null
  savedContract?: SavedContractPrefill | null
  onCaseId?: (caseId: string) => void
  initialStep?: CostReductionStep
}) {
  const { locale, t } = useLanguage()
  const l = locale === "de" ? "de" : "bg"
  const copy = t.chat.costReduction
  const [form, setForm] = useState<CostReductionForm>(() => initialCostReductionForm({ profile, locale: l }))
  const [step, setStep] = useState<CostReductionStep>(initialStep)
  const [files, setFiles] = useState<File[]>([])
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState(false)
  const [pendingPrefill, setPendingPrefill] = useState<ScannerPrefill | null>(null)
  const [prefillConfirmed, setPrefillConfirmed] = useState(false)
  const [savedApplied, setSavedApplied] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<CostReductionState | null>(null)
  const [missing, setMissing] = useState<string[]>([])
  const [updateValues, setUpdateValues] = useState<Record<string, string>>({})
  const [updating, setUpdating] = useState(false)
  const [updateStatus, setUpdateStatus] = useState<"idle" | "saved" | "error">("idle")
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  function update<K extends keyof CostReductionForm>(key: K, value: CostReductionForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    if (result && !result.ok) setResult(null)
  }

  async function onFilesPicked(list: FileList | null) {
    if (!list) return
    const picked = Array.from(list).filter((file) => file.size > 0).slice(0, Math.max(0, 3 - files.length))
    if (picked.length === 0) return
    setFiles((current) => [...current, ...picked].slice(0, 3))
    setPendingPrefill(null)
    setPrefillConfirmed(false)
    setScanError(false)
    setScanning(true)
    try {
      const perFile: ExtractedField[][] = []
      for (const file of picked) {
        try {
          const analysis = await analysePage(file)
          perFile.push(analysis.fields)
        } catch {
          perFile.push([])
          setScanError(true)
        }
      }
      const prefill = scannerPrefillFromFields(mergeFieldPages(perFile))
      if (hasScannerPrefill(prefill)) setPendingPrefill(prefill)
    } finally {
      setScanning(false)
    }
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, i) => i !== index))
    setPendingPrefill(null)
    setPrefillConfirmed(false)
  }

  function confirmPrefill() {
    if (!pendingPrefill) return
    setForm((current) => applyScannerPrefill(current, pendingPrefill))
    setPendingPrefill(null)
    setPrefillConfirmed(true)
  }

  function useSavedContract() {
    if (!savedContract) return
    setForm((current) => applySavedContractPrefill(current, savedContract))
    setSavedApplied(true)
  }

  function next() {
    setStep((current) => nextCostStep(current, form, files.length))
  }

  function back() {
    setStep((current) => previousCostStep(current, form, files.length))
  }

  async function submit() {
    if (submitting) return
    setSubmitting(true)
    try {
      const outcome = await submitCostReductionForm({ form, files, locale: l })
      setResult(outcome)
      if (outcome.ok && outcome.caseId) {
        onCaseId?.(outcome.caseId)
        setMissing(outcome.missingFactKeys)
      }
    } catch {
      setResult({ ...initialCostReductionState, error: "create_failed" })
    } finally {
      setSubmitting(false)
    }
  }

  const mergedForm: CostReductionForm = {
    ...form,
    ...Object.fromEntries(
      Object.entries(updateValues).flatMap(([key, value]) => {
        const field = STEP3_FIELD_MAP[key]
        return field ? [[field, value]] : []
      }),
    ),
  }

  async function saveMissing() {
    if (!result?.caseId || updating) return
    setUpdating(true)
    setUpdateStatus("idle")
    try {
      const updated = await updateCostReductionForm({
        form: mergedForm,
        caseId: result.caseId,
        locale: l,
        missingKeys: missing,
      })
      if (!updated.ok) {
        setUpdateStatus("error")
        return
      }
      setForm(mergedForm)
      setMissing(updated.missingFactKeys)
      setUpdateValues({})
      setUpdateStatus("saved")
    } catch {
      setUpdateStatus("error")
    } finally {
      setUpdating(false)
    }
  }

  if (result?.ok && result.caseId) {
    return (
      <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="positive">{copy.submitted}</Badge>
        </div>
        <p className="text-sm text-[color:var(--text)]">{copy.submittedNote}</p>
        {result.urgent ? <p className="text-sm font-medium text-[color:var(--text)]">{copy.urgentSuccess}</p> : null}
        {missing.length > 0 ? (
          <>
            <p className="text-sm text-[color:var(--text-muted)]">
              {copy.missingHeading} {missing.map((key) => copy.step3Fields[key as keyof typeof copy.step3Fields] ?? key).join(", ")}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {missing.map((key) => {
                const field = STEP3_FIELD_MAP[key]
                if (!field) return null
                return (
                  <label key={key} className="block space-y-1">
                    <span className="text-xs font-semibold text-[color:var(--text-muted)]">
                      {copy.step3Fields[key as keyof typeof copy.step3Fields] ?? key}
                    </span>
                    <input
                      value={updateValues[key] ?? String(form[field] ?? "")}
                      onChange={(event) => {
                        setUpdateValues((current) => ({ ...current, [key]: event.target.value }))
                        setUpdateStatus("idle")
                      }}
                      className={inputClass}
                    />
                  </label>
                )
              })}
            </div>
            <PillButton variant="accent" disabled={updating} onClick={() => void saveMissing()}>
              {updating ? copy.updating : copy.updateSubmit}
            </PillButton>
            {updateStatus === "saved" ? <p role="status" className="text-sm text-[color:var(--text-muted)]">{copy.updated}</p> : null}
            {updateStatus === "error" ? <p role="alert" className="text-sm text-destructive">{copy.updateError}</p> : null}
          </>
        ) : (
          <p className="text-sm text-[color:var(--text-muted)]">{copy.ready}</p>
        )}
        <PillButton variant="glass" href={`/${l}/guide/${result.caseId}`}>{copy.openCase}</PillButton>
      </GlassCard>
    )
  }

  const errorText = result && !result.ok
    ? result.error === "consent"
      ? copy.errorConsent
      : result.error === "invalid"
        ? copy.errorInvalid
        : result.error === "upload_failed"
          ? copy.errorUpload
          : result.error === "unauthorized"
            ? copy.errorAuth
            : copy.errorGeneric
    : null

  const selectedStep3 = missingCostFields(form, files.length)

  return (
    <GlassCard hover={false} className="max-w-[95%] space-y-3 self-start rounded-bl-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">{copy.title}</Badge>
        <span className="text-xs text-[color:var(--text-muted)]">{copy.stepLabel.replace("{step}", String(step))}</span>
      </div>

      {step === 1 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.step1Title}</h3>
          <div>
            <p className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.energyTypeLabel}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {ENERGY_OPTIONS[l].map((option) => (
                <PillButton
                  key={option}
                  variant={form.energyType === option ? "accent" : "glass"}
                  onClick={() => update("energyType", option)}
                >
                  {option}
                </PillButton>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.purposeLabel}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {PURPOSES.map((purpose) => (
                <PillButton
                  key={purpose}
                  variant={form.requestPurpose === purpose ? "accent" : "glass"}
                  onClick={() => update("requestPurpose", purpose)}
                >
                  {copy.purposes[purpose]}
                </PillButton>
              ))}
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm text-[color:var(--text)]">
            <input
              type="checkbox"
              checked={form.urgentNotice}
              onChange={(event) => update("urgentNotice", event.target.checked)}
              className="mt-1 size-4"
            />
            <span>{copy.urgentNotice}</span>
          </label>
          <PillButton variant="accent" disabled={!form.energyType.trim()} onClick={next}>{copy.next}</PillButton>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.step2Title}</h3>
          <p className="text-xs text-[color:var(--text-muted)]">{copy.step2Hint}</p>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.documentTypeLabel}</span>
            <select
              value={form.documentType}
              onChange={(event) => update("documentType", event.target.value)}
              className={inputClass}
            >
              {DOCUMENT_OPTIONS[l].map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="application/pdf,image/jpeg,image/png"
            className="sr-only"
            onChange={(event) => {
              void onFilesPicked(event.target.files)
              event.target.value = ""
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <PillButton
              variant="glass"
              disabled={files.length >= 3 || scanning}
              onClick={() => fileInputRef.current?.click()}
            >
              {copy.addDocument}
            </PillButton>
            <span className="text-xs text-[color:var(--text-muted)]">
              {copy.documentsSelected.replace("{count}", String(files.length))}
            </span>
          </div>
          {files.length > 0 ? (
            <ul className="space-y-1.5">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 rounded-2xl border border-white/60 bg-white/50 px-3 py-2 text-xs">
                  <span className="min-w-0 truncate text-[color:var(--text)]">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    className="min-h-9 shrink-0 rounded-full px-2 font-semibold text-[color:var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"
                  >
                    {copy.remove}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {scanning ? <p role="status" className="text-sm text-[color:var(--text-muted)]">{copy.scanning}</p> : null}
          {scanError ? <p role="alert" className="text-sm text-destructive">{copy.scanFailed}</p> : null}
          {pendingPrefill ? (
            <div className="space-y-2 rounded-2xl border border-white/60 bg-white/50 p-3">
              <p className="text-sm font-semibold text-[color:var(--text)]">{copy.confirmPrefillTitle}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {SCANNER_FIELDS.map((key) => (
                  <label key={key} className="block space-y-1">
                    <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.scannerFields[key]}</span>
                    <input
                      value={pendingPrefill[key]}
                      onChange={(event) => setPendingPrefill((current) => (current ? { ...current, [key]: event.target.value } : current))}
                      className={inputClass}
                    />
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <PillButton variant="accent" onClick={confirmPrefill}>{copy.confirmPrefill}</PillButton>
                <PillButton variant="glass" onClick={() => setPendingPrefill(null)}>{copy.discardPrefill}</PillButton>
              </div>
            </div>
          ) : null}
          {prefillConfirmed ? <p role="status" className="text-xs text-[color:var(--text-muted)]">{copy.prefillConfirmed}</p> : null}
          {savedContract ? (
            <div className="flex flex-wrap items-center gap-2">
              <PillButton variant="glass" onClick={useSavedContract}>{copy.useSavedContract}</PillButton>
              {savedApplied ? <span role="status" className="text-xs text-[color:var(--text-muted)]">{copy.savedApplied}</span> : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <PillButton variant="glass" onClick={back}>{copy.back}</PillButton>
            <PillButton variant="accent" disabled={scanning} onClick={next}>{files.length === 0 ? copy.skip : copy.next}</PillButton>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.step3Title}</h3>
          <p className="text-xs text-[color:var(--text-muted)]">{copy.step3Hint}</p>
          {savedContract ? (
            <div className="flex flex-wrap items-center gap-2">
              <PillButton variant="glass" onClick={useSavedContract}>{copy.useSavedContract}</PillButton>
              {savedApplied ? <span role="status" className="text-xs text-[color:var(--text-muted)]">{copy.savedApplied}</span> : null}
            </div>
          ) : null}
          {selectedStep3.length === 0 ? (
            <p className="text-sm text-[color:var(--text-muted)]">{copy.step3Complete}</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {selectedStep3.map((key) => {
                const field = STEP3_FIELD_MAP[key]
                if (!field) return null
                return (
                  <label key={key} className="block space-y-1">
                    <span className="text-xs font-semibold text-[color:var(--text-muted)]">
                      {copy.step3Fields[key as keyof typeof copy.step3Fields] ?? key}
                    </span>
                    <input
                      value={String(form[field] ?? "")}
                      onChange={(event) => update(field, event.target.value)}
                      inputMode={key === "postcode" || key === "annual_consumption_kwh" ? "numeric" : key === "monthly_payment_eur" ? "decimal" : undefined}
                      className={inputClass}
                    />
                  </label>
                )
              })}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <PillButton variant="glass" onClick={back}>{copy.back}</PillButton>
            <PillButton variant="accent" onClick={next}>{copy.next}</PillButton>
          </div>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[color:var(--text)]">{copy.step4Title}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.fields.firstName}</span>
              <input value={form.firstName} onChange={(event) => update("firstName", event.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.fields.lastName}</span>
              <input value={form.lastName} onChange={(event) => update("lastName", event.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.fields.email}</span>
              <input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.fields.mobile}</span>
              <input type="tel" value={form.mobile} onChange={(event) => update("mobile", event.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.fields.birthDate}</span>
              <input type="date" value={form.birthDate} onChange={(event) => update("birthDate", event.target.value)} className={inputClass} />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[color:var(--text-muted)]">{copy.fields.details}</span>
            <textarea
              value={form.details}
              onChange={(event) => update("details", event.target.value)}
              rows={3}
              maxLength={3000}
              className={inputClass}
            />
          </label>
          <label className="flex items-start gap-2 text-sm text-[color:var(--text)]">
            <input
              type="checkbox"
              required
              checked={form.consent}
              onChange={(event) => update("consent", event.target.checked)}
              className="mt-1 size-4"
            />
            <span>
              {copy.consent}{" "}
              <a href={`/${l}/datenschutz`} className="font-medium text-[color:var(--accent)] underline">{copy.privacy}</a>.
            </span>
          </label>
          {errorText ? <p role="alert" className="text-sm text-destructive">{errorText}</p> : null}
          <div className="flex flex-wrap gap-2">
            <PillButton variant="glass" onClick={back}>{copy.back}</PillButton>
            <PillButton variant="accent" disabled={submitting || !canSubmitCostReduction(form)} onClick={() => void submit()}>
              {submitting ? copy.submitting : copy.submit}
            </PillButton>
          </div>
        </div>
      ) : null}
    </GlassCard>
  )
}
