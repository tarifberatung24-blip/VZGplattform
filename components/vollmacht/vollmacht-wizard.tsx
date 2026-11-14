"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { ScannerCopy } from "@/lib/horizon/vollmacht/scanner-copy"

/**
 * Manual four-step Vollmacht wizard. Mobile-first: one small group of fields per
 * step, a visible "step n/4" counter and a progress bar, Back/Next, per-step
 * validation, and autosave so a reload resumes where the customer stopped.
 *
 * The draft is kept in `sessionStorage`, not `localStorage`: it is personal data
 * (name, address), so it must not survive the tab and must not be shared across
 * tabs. Nothing here touches documents or the profile.
 */

export type WizardData = {
  subject: "me" | "other"
  firstName: string
  lastName: string
  street: string
  postalCode: string
  city: string
  email: string
  birthDate: string
  scopes: string[]
}

export const EMPTY_WIZARD_DATA: WizardData = {
  subject: "me",
  firstName: "",
  lastName: "",
  street: "",
  postalCode: "",
  city: "",
  email: "",
  birthDate: "",
  scopes: [],
}

const STORAGE_KEY = "horizon.vollmacht.wizard.v1"
const STEP_COUNT = 4

export type WizardScopeOption = { value: string; label: string }

export type VollmachtWizardProps = {
  copy: ScannerCopy
  scopes: WizardScopeOption[]
  initialData?: WizardData
  onComplete: (data: WizardData) => void
}

type Errors = Partial<Record<keyof WizardData, boolean>>

function loadDraft(): WizardData | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as WizardData) : null
  } catch {
    return null
  }
}

export function VollmachtWizard({ copy, scopes, initialData, onComplete }: VollmachtWizardProps) {
  const [step, setStep] = useState(1)
  const [data, setData] = useState<WizardData>(initialData ?? EMPTY_WIZARD_DATA)
  const [errors, setErrors] = useState<Errors>({})
  const [resumeOffered, setResumeOffered] = useState(false)

  // Offer to resume a saved draft; the customer keeps control of the decision.
  useEffect(() => {
    const draft = loadDraft()
    if (draft && !initialData) setResumeOffered(true)
  }, [initialData])

  // Autosave on every change, in session storage only.
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // A full or blocked storage must not break the wizard.
    }
  }, [data])

  const set = <K extends keyof WizardData>(key: K, value: WizardData[K]) => {
    setData((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: false }))
  }

  const stepValid = useMemo(() => {
    if (step === 1) return data.subject === "me" || data.subject === "other"
    if (step === 2) {
      const base = Boolean(data.firstName.trim() && data.lastName.trim() && data.street.trim() && data.postalCode.trim() && data.city.trim())
      const email = data.email.trim() === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email.trim())
      return base && email
    }
    if (step === 3) return data.scopes.length > 0
    return true
  }, [step, data])

  const next = () => {
    if (!stepValid) {
      setErrors({
        firstName: step === 2 && !data.firstName.trim(),
        lastName: step === 2 && !data.lastName.trim(),
        street: step === 2 && !data.street.trim(),
        postalCode: step === 2 && !data.postalCode.trim(),
        city: step === 2 && !data.city.trim(),
      })
      return
    }
    setStep((current) => Math.min(STEP_COUNT, current + 1))
  }

  const progress = (step / STEP_COUNT) * 100

  return (
    <section className="paper space-y-6 p-5 sm:p-7" aria-labelledby="vollmacht-wizard-title">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{copy.manualTitle}</p>
        <h2 id="vollmacht-wizard-title" className="mt-2 text-2xl font-semibold">{copy.manualIntro}</h2>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{`${copy.stepOf} ${step}/${STEP_COUNT}`}</span>
          <span>{step === 1 ? copy.step1 : step === 2 ? copy.step2 : step === 3 ? copy.step3 : copy.step4}</span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={STEP_COUNT}>
          <div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {resumeOffered ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-secondary/40 p-3 text-sm">
          <span>{copy.resume}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const draft = loadDraft()
              if (draft) setData(draft)
              setResumeOffered(false)
            }}
          >
            {copy.resume}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setData(EMPTY_WIZARD_DATA)
              setResumeOffered(false)
            }}
          >
            {copy.startOver}
          </Button>
        </div>
      ) : null}

      {step === 1 ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">{copy.forWhom}</legend>
          {(["me", "other"] as const).map((value) => (
            <label key={value} className="flex items-center gap-3 text-sm">
              <input type="radio" name="wizard-subject" checked={data.subject === value} onChange={() => set("subject", value)} />
              {value === "me" ? copy.forMe : copy.forOther}
            </label>
          ))}
        </fieldset>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="wizard-first-name">{copy.firstName}</Label>
            <Input id="wizard-first-name" value={data.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" aria-invalid={Boolean(errors.firstName)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard-last-name">{copy.lastName}</Label>
            <Input id="wizard-last-name" value={data.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="family-name" aria-invalid={Boolean(errors.lastName)} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="wizard-street">{copy.street}</Label>
            <Input id="wizard-street" value={data.street} onChange={(e) => set("street", e.target.value)} autoComplete="street-address" aria-invalid={Boolean(errors.street)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard-postal-code">{copy.postalCode}</Label>
            <Input id="wizard-postal-code" value={data.postalCode} onChange={(e) => set("postalCode", e.target.value)} autoComplete="postal-code" inputMode="numeric" aria-invalid={Boolean(errors.postalCode)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard-city">{copy.city}</Label>
            <Input id="wizard-city" value={data.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" aria-invalid={Boolean(errors.city)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard-email">{copy.email}</Label>
            <Input id="wizard-email" type="email" value={data.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard-birth-date">{copy.birthDate}</Label>
            <Input id="wizard-birth-date" type="date" value={data.birthDate} onChange={(e) => set("birthDate", e.target.value)} />
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">{copy.rights}</legend>
          {scopes.map((scope) => (
            <label key={scope.value} className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={data.scopes.includes(scope.value)}
                onChange={(event) =>
                  set("scopes", event.target.checked ? [...data.scopes, scope.value] : data.scopes.filter((value) => value !== scope.value))
                }
              />
              {scope.label}
            </label>
          ))}
        </fieldset>
      ) : null}

      {step === 4 ? (
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{copy.firstName}</dt><dd>{data.firstName || copy.reviewEmpty}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{copy.lastName}</dt><dd>{data.lastName || copy.reviewEmpty}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{copy.street}</dt><dd>{data.street || copy.reviewEmpty}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{copy.postalCode}</dt><dd>{data.postalCode || copy.reviewEmpty}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{copy.city}</dt><dd>{data.city || copy.reviewEmpty}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{copy.rights}</dt><dd>{data.scopes.length}</dd></div>
        </dl>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" onClick={() => setStep((current) => Math.max(1, current - 1))} disabled={step === 1}>
          {copy.back}
        </Button>
        {step < STEP_COUNT ? (
          <Button type="button" className="ml-auto" onClick={next} disabled={!stepValid}>
            {copy.next}
          </Button>
        ) : (
          <Button type="button" className="ml-auto" onClick={() => onComplete(data)}>
            {copy.continueToSignature}
          </Button>
        )}
      </div>
    </section>
  )
}
