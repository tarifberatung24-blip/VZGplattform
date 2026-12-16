import type { ExtractedField } from "@/lib/scanner/field-extraction"
import { deriveServiceRequestReadiness } from "@/lib/horizon/service-requests/readiness"
import {
  startCostReductionRequest,
  updateCostReductionDetails,
} from "@/lib/horizon/cost-reduction/actions"
import {
  initialCostReductionState,
  initialUpdateCostReductionDetailsState,
  type CostReductionState,
  type UpdateCostReductionDetailsState,
} from "@/lib/horizon/cost-reduction/state"

export type CostReductionStep = 1 | 2 | 3 | 4
export type CostRequestPurpose = "tariff_check" | "bill_help" | "urgent_support"

export type CostReductionForm = {
  requestPurpose: CostRequestPurpose
  urgentNotice: boolean
  energyType: string
  provider: string
  address: string
  customerNumber: string
  contractNumber: string
  meterNumber: string
  maloId: string
  postcode: string
  annualConsumption: string
  monthlyPayment: string
  contractInfo: string
  details: string
  documentType: string
  firstName: string
  lastName: string
  email: string
  mobile: string
  birthDate: string
  consent: boolean
}

export type CostProfilePrefill = {
  firstName?: string | null
  lastName?: string | null
  email?: string | null
}

export type SavedContractPrefill = {
  provider?: string | null
  contractNumber?: string | null
  startDate?: string | null
  endDate?: string | null
  noticePeriod?: string | null
  cancellationDeadline?: string | null
}

export type ScannerPrefill = {
  provider: string
  address: string
  customerNumber: string
  contractNumber: string
  meterNumber: string
  maloId: string
  postcode: string
}

export const ENERGY_OPTIONS: Record<"bg" | "de", readonly string[]> = {
  bg: ["Ток", "Газ", "Ток и газ", "Отопление", "Не знам"],
  de: ["Strom", "Gas", "Strom und Gas", "Wärme", "Ich weiß es nicht"],
}

export const DOCUMENT_OPTIONS: Record<"bg" | "de", readonly string[]> = {
  bg: ["Jahresabrechnung ток / газ / отопление", "Договор за актуална тарифа", "Друг подходящ документ"],
  de: ["Jahresabrechnung Strom / Gas / Wärme", "Vertragsunterlagen aktueller Tarif", "Andere passende Unterlagen"],
}

export const STEP3_FIELD_MAP: Record<string, keyof CostReductionForm> = {
  postcode: "postcode",
  current_provider: "provider",
  annual_consumption_kwh: "annualConsumption",
  monthly_payment_eur: "monthlyPayment",
}

export function initialCostReductionForm(input: {
  profile?: CostProfilePrefill | null
  locale: "bg" | "de"
  documentType?: string
}): CostReductionForm {
  return {
    requestPurpose: "tariff_check",
    urgentNotice: false,
    energyType: "",
    provider: "",
    address: "",
    customerNumber: "",
    contractNumber: "",
    meterNumber: "",
    maloId: "",
    postcode: "",
    annualConsumption: "",
    monthlyPayment: "",
    contractInfo: "",
    details: "",
    documentType: input.documentType ?? DOCUMENT_OPTIONS[input.locale][0],
    firstName: input.profile?.firstName?.trim() ?? "",
    lastName: input.profile?.lastName?.trim() ?? "",
    email: input.profile?.email?.trim() ?? "",
    mobile: "",
    birthDate: "",
    consent: false,
  }
}

export function scannerPrefillFromFields(fields: readonly ExtractedField[]): ScannerPrefill {
  const values = new Map<string, string>()
  for (const field of fields) {
    if (typeof field.value === "string" && field.value.trim()) values.set(field.key, field.value.trim())
  }
  const address = values.get("address") ?? ""
  return {
    provider: values.get("providerName") ?? "",
    address,
    customerNumber: values.get("customerNumber") ?? "",
    contractNumber: values.get("contractNumber") ?? "",
    meterNumber: values.get("meterNumber") ?? "",
    maloId: values.get("maloId") ?? "",
    postcode: /\b(\d{5})\b/.exec(address)?.[1] ?? "",
  }
}

export function hasScannerPrefill(prefill: ScannerPrefill): boolean {
  return Object.values(prefill).some((value) => value.trim().length > 0)
}

/** Only called after the user confirms the scanned suggestions. */
export function applyScannerPrefill(form: CostReductionForm, prefill: ScannerPrefill): CostReductionForm {
  return {
    ...form,
    provider: prefill.provider.trim() || form.provider,
    address: prefill.address.trim(),
    customerNumber: prefill.customerNumber.trim(),
    contractNumber: prefill.contractNumber.trim(),
    meterNumber: prefill.meterNumber.trim(),
    maloId: prefill.maloId.trim(),
    postcode: prefill.postcode.trim() || form.postcode,
  }
}

export function applySavedContractPrefill(form: CostReductionForm, saved: SavedContractPrefill): CostReductionForm {
  const provider = saved.provider?.trim() || form.provider
  const details = [
    saved.startDate?.trim() ? `Beginn: ${saved.startDate.trim()}` : "",
    saved.endDate?.trim() ? `Ende: ${saved.endDate.trim()}` : "",
    saved.noticePeriod?.trim() ? `Kündigungsfrist: ${saved.noticePeriod.trim()}` : "",
    saved.cancellationDeadline?.trim() ? `Kündigungstermin: ${saved.cancellationDeadline.trim()}` : "",
  ].filter(Boolean)
  const contractInfo = details.length
    ? [form.contractInfo.trim(), details.join("; ")].filter(Boolean).join("; ")
    : form.contractInfo
  return {
    ...form,
    provider,
    contractNumber: saved.contractNumber?.trim() || form.contractNumber,
    contractInfo,
  }
}

export function contractInfoValue(form: CostReductionForm): string {
  return [
    form.contractInfo.trim(),
    form.address.trim() ? `Adresse: ${form.address.trim()}` : "",
    form.customerNumber.trim() ? `Kunden-Nr: ${form.customerNumber.trim()}` : "",
    form.contractNumber.trim() ? `Vertrags-Nr: ${form.contractNumber.trim()}` : "",
    form.meterNumber.trim() ? `Zähler: ${form.meterNumber.trim()}` : "",
    form.maloId.trim() ? `MaLo-ID: ${form.maloId.trim()}` : "",
  ].filter(Boolean).join("; ")
}

export function costReadinessFacts(form: CostReductionForm): Array<{ key: string; value: string }> {
  return [
    { key: "postcode", value: form.postcode.trim() },
    { key: "current_provider", value: form.provider.trim() },
    { key: "annual_consumption_kwh", value: form.annualConsumption.trim() },
    { key: "monthly_payment_eur", value: form.monthlyPayment.trim() },
    { key: "energy_urgency", value: form.urgentNotice ? "urgent" : "standard" },
  ]
}

/** Reuses the existing readiness check to ask only for what is still missing. */
export function missingCostFields(form: CostReductionForm, documentCount: number): string[] {
  return deriveServiceRequestReadiness({
    serviceType: "energy_cost_check",
    facts: costReadinessFacts(form),
    documentCount,
  }).missingFactKeys
}

export function nextCostStep(step: CostReductionStep, form: CostReductionForm, documentCount: number): CostReductionStep {
  if (step === 1) return 2
  if (step === 2) return missingCostFields(form, documentCount).length > 0 ? 3 : 4
  if (step === 3) return 4
  return 4
}

export function previousCostStep(step: CostReductionStep, form: CostReductionForm, documentCount: number): CostReductionStep {
  if (step === 4) return missingCostFields(form, documentCount).length > 0 ? 3 : 2
  if (step === 3) return 2
  return 1
}

export function canSubmitCostReduction(form: CostReductionForm): boolean {
  return Boolean(
    form.consent &&
      form.firstName.trim() &&
      form.lastName.trim() &&
      form.email.includes("@") &&
      form.mobile.trim() &&
      form.energyType.trim(),
  )
}

export function buildCostReductionFormData(
  form: CostReductionForm,
  files: readonly File[],
  locale: "bg" | "de",
): FormData {
  const data = new FormData()
  data.set("locale", locale)
  data.set("requestPurpose", form.requestPurpose)
  if (form.urgentNotice) data.set("urgentNotice", "yes")
  data.set("documentType", form.documentType)
  for (const file of files.slice(0, 3)) data.append("documents", file)
  data.set("firstName", form.firstName.trim())
  data.set("lastName", form.lastName.trim())
  data.set("email", form.email.trim())
  data.set("mobile", form.mobile.trim())
  data.set("birthDate", form.birthDate.trim())
  data.set("energyType", form.energyType.trim())
  data.set("provider", form.provider.trim())
  data.set("postcode", form.postcode.trim())
  data.set("annualConsumption", form.annualConsumption.trim())
  data.set("monthlyPayment", form.monthlyPayment.trim())
  data.set("contractInfo", contractInfoValue(form))
  data.set("details", form.details.trim())
  if (form.consent) data.set("consent", "yes")
  return data
}

export async function submitCostReductionForm(input: {
  form: CostReductionForm
  files: readonly File[]
  locale: "bg" | "de"
}): Promise<CostReductionState> {
  return startCostReductionRequest(
    initialCostReductionState,
    buildCostReductionFormData(input.form, input.files, input.locale),
  )
}

export function buildCostReductionUpdateFormData(input: {
  form: CostReductionForm
  caseId: string
  locale: "bg" | "de"
  missingKeys: readonly string[]
}): FormData {
  const data = new FormData()
  data.set("caseId", input.caseId)
  data.set("locale", input.locale)
  for (const key of input.missingKeys) {
    const field = STEP3_FIELD_MAP[key]
    if (field) data.set(field, String(input.form[field]).trim())
  }
  return data
}

export async function updateCostReductionForm(input: {
  form: CostReductionForm
  caseId: string
  locale: "bg" | "de"
  missingKeys: readonly string[]
}): Promise<UpdateCostReductionDetailsState> {
  return updateCostReductionDetails(
    initialUpdateCostReductionDetailsState,
    buildCostReductionUpdateFormData(input),
  )
}
