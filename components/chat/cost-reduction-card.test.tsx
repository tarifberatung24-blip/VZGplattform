import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  update: vi.fn(),
}))

vi.mock("@/lib/horizon/cost-reduction/actions", () => ({
  startCostReductionRequest: mocks.start,
  updateCostReductionDetails: mocks.update,
}))

import { LanguageProvider } from "@/lib/i18n/language-context"
import { getDictionary } from "@/lib/i18n/dictionaries"
import type { ExtractedField } from "@/lib/scanner/field-extraction"
import {
  applyScannerPrefill,
  applySavedContractPrefill,
  buildCostReductionFormData,
  canSubmitCostReduction,
  initialCostReductionForm,
  missingCostFields,
  nextCostStep,
  previousCostStep,
  scannerPrefillFromFields,
  submitCostReductionForm,
  updateCostReductionForm,
  type CostReductionForm,
} from "@/lib/chat/cost-reduction-flow"
import { CostReductionCard } from "./cost-reduction-card"

const bg = getDictionary("bg")
const de = getDictionary("de")

const profile = { firstName: "Ana", lastName: "Petrova", email: "ana@example.de" }

function completeForm(overrides: Partial<CostReductionForm> = {}): CostReductionForm {
  return {
    ...initialCostReductionForm({ profile, locale: "bg" }),
    energyType: "Ток",
    provider: "Stadtwerke GmbH",
    postcode: "10115",
    annualConsumption: "2500",
    monthlyPayment: "85",
    contractInfo: "Vertrag bis 2026-12-31",
    documentType: "Jahresabrechnung ток / газ / отопление",
    mobile: "+49 170 123456",
    consent: true,
    ...overrides,
  }
}

function scannerFields(): ExtractedField[] {
  return [
    { key: "providerName", value: "Stadtwerke GmbH", confidence: 0.6, page: 1, evidence: "Anbieter: Stadtwerke GmbH" },
    { key: "address", value: "Musterstraße 12, 10115 Berlin", confidence: 0.7, page: 1, evidence: "Musterstraße 12, 10115 Berlin" },
    { key: "customerNumber", value: "K-100200", confidence: 0.8, page: 1, evidence: "Kundennummer: K-100200" },
    { key: "contractNumber", value: "V-900800", confidence: 0.8, page: 1, evidence: "Vertragsnummer: V-900800" },
    { key: "meterNumber", value: "Z-12345", confidence: 0.75, page: 1, evidence: "Zählernummer: Z-12345" },
    { key: "maloId", value: "MALO123456", confidence: 0.85, page: 1, evidence: "MaLo-ID: MALO123456" },
    { key: "firstName", value: null, confidence: 0, page: null, evidence: null },
    { key: "lastName", value: null, confidence: 0, page: null, evidence: null },
  ]
}

beforeEach(() => {
  mocks.start.mockReset().mockResolvedValue({
    ok: true,
    caseId: "case-energy-1",
    uploadedCount: 1,
    missingFactKeys: ["postcode"],
    urgent: false,
    error: null,
  })
  mocks.update.mockReset().mockResolvedValue({ ok: true, missingFactKeys: [], error: null })
})

describe("cost reduction steps", () => {
  it("asks only the still-missing fields and skips step 3 when nothing is missing", () => {
    const form = initialCostReductionForm({ profile, locale: "bg" })
    expect(nextCostStep(1, { ...form, energyType: "Ток" }, 0)).toBe(2)
    expect(missingCostFields({ ...form, energyType: "Ток" }, 0)).toEqual([
      "postcode",
      "current_provider",
      "annual_consumption_kwh",
      "monthly_payment_eur",
    ])
    expect(nextCostStep(2, { ...form, energyType: "Ток" }, 0)).toBe(3)
    expect(previousCostStep(3, form, 0)).toBe(2)

    const withDocument = { ...form, energyType: "Ток", postcode: "10115" }
    expect(missingCostFields(withDocument, 1)).toEqual([])
    expect(nextCostStep(2, withDocument, 1)).toBe(4)
    expect(previousCostStep(4, withDocument, 1)).toBe(2)
  })

  it("prefills first name, last name and email from the profile but not the phone", () => {
    const form = initialCostReductionForm({ profile, locale: "bg" })
    expect(form.firstName).toBe("Ana")
    expect(form.lastName).toBe("Petrova")
    expect(form.email).toBe("ana@example.de")
    expect(form.mobile).toBe("")
    expect(form.consent).toBe(false)
  })

  it("does not accept scanner prefill until the user confirms it", () => {
    const base = initialCostReductionForm({ profile, locale: "bg" })
    const prefill = scannerPrefillFromFields(scannerFields())
    expect(prefill).toMatchObject({
      provider: "Stadtwerke GmbH",
      address: "Musterstraße 12, 10115 Berlin",
      customerNumber: "K-100200",
      contractNumber: "V-900800",
      meterNumber: "Z-12345",
      maloId: "MALO123456",
      postcode: "10115",
    })

    const before = buildCostReductionFormData(base, [], "bg")
    expect(before.get("provider")).toBe("")
    expect(before.get("postcode")).toBe("")
    expect(before.get("contractInfo")).toBe("")

    const applied = applyScannerPrefill(base, prefill)
    const after = buildCostReductionFormData(applied, [], "bg")
    expect(after.get("provider")).toBe("Stadtwerke GmbH")
    expect(after.get("postcode")).toBe("10115")
    expect(String(after.get("contractInfo"))).toContain("Adresse: Musterstraße 12, 10115 Berlin")
    expect(String(after.get("contractInfo"))).toContain("Kunden-Nr: K-100200")
    expect(String(after.get("contractInfo"))).toContain("Vertrags-Nr: V-900800")
    expect(String(after.get("contractInfo"))).toContain("Zähler: Z-12345")
    expect(String(after.get("contractInfo"))).toContain("MaLo-ID: MALO123456")
  })

  it("prefills from an already saved contract on request", () => {
    const form = initialCostReductionForm({ profile, locale: "de" })
    const applied = applySavedContractPrefill(form, {
      provider: "Stadtwerke GmbH",
      contractNumber: "V-9",
      startDate: "2024-01-01",
      endDate: "2026-12-31",
      noticePeriod: "3 Monate",
      cancellationDeadline: "2026-11-30",
    })
    expect(applied.provider).toBe("Stadtwerke GmbH")
    expect(applied.contractNumber).toBe("V-9")
    expect(applied.contractInfo).toContain("Ende: 2026-12-31")
    expect(buildCostReductionFormData(applied, [], "de").get("contractInfo")).toContain("Vertrags-Nr: V-9")
  })

  it("requires the mandatory consent before submit", () => {
    const form = completeForm({ consent: false })
    expect(canSubmitCostReduction(form)).toBe(false)
    expect(buildCostReductionFormData(form, [], "bg").get("consent")).toBeNull()
    expect(canSubmitCostReduction({ ...form, consent: true })).toBe(true)
    expect(buildCostReductionFormData({ ...form, consent: true }, [], "bg").get("consent")).toBe("yes")
    expect(canSubmitCostReduction({ ...form, consent: true, mobile: "" })).toBe(false)
  })
})

describe("cost reduction submit payload", () => {
  it("sends the same FormData fields the existing cost-reduction form sends", async () => {
    const form = completeForm({ urgentNotice: true, requestPurpose: "urgent_support", details: "Bitte prüfen" })
    const file1 = new File(["%PDF-1.7"], "rechnung.pdf", { type: "application/pdf" })
    const file2 = new File(["x"], "vertrag.jpg", { type: "image/jpeg" })
    const data = buildCostReductionFormData(form, [file1, file2], "bg")

    expect(data.get("locale")).toBe("bg")
    expect(data.get("requestPurpose")).toBe("urgent_support")
    expect(data.get("urgentNotice")).toBe("yes")
    expect(data.get("documentType")).toBe("Jahresabrechnung ток / газ / отопление")
    expect(data.getAll("documents")).toHaveLength(2)
    expect(data.get("firstName")).toBe("Ana")
    expect(data.get("lastName")).toBe("Petrova")
    expect(data.get("email")).toBe("ana@example.de")
    expect(data.get("mobile")).toBe("+49 170 123456")
    expect(data.get("birthDate")).toBe("")
    expect(data.get("energyType")).toBe("Ток")
    expect(data.get("provider")).toBe("Stadtwerke GmbH")
    expect(data.get("postcode")).toBe("10115")
    expect(data.get("annualConsumption")).toBe("2500")
    expect(data.get("monthlyPayment")).toBe("85")
    expect(data.get("contractInfo")).toBe("Vertrag bis 2026-12-31")
    expect(data.get("details")).toBe("Bitte prüfen")
    expect(data.get("consent")).toBe("yes")

    await submitCostReductionForm({ form, files: [file1, file2], locale: "bg" })
    expect(mocks.start).toHaveBeenCalledOnce()
    const [initialState, sent] = mocks.start.mock.calls[0]
    expect(initialState).toMatchObject({ ok: false, caseId: null, error: null })
    expect(sent instanceof FormData).toBe(true)
    expect((sent as FormData).get("provider")).toBe("Stadtwerke GmbH")
    expect((sent as FormData).get("consent")).toBe("yes")
  })

  it("sends later missing-field edits through the existing update action", async () => {
    const form = completeForm({ postcode: "80331" })
    const updated = await updateCostReductionForm({
      form,
      caseId: "case-energy-1",
      locale: "bg",
      missingKeys: ["postcode", "annual_consumption_kwh"],
    })
    expect(updated).toMatchObject({ ok: true, missingFactKeys: [] })
    expect(mocks.update).toHaveBeenCalledOnce()
    const [initialState, sent] = mocks.update.mock.calls[0]
    expect(initialState).toMatchObject({ ok: false, error: null })
    expect(sent instanceof FormData).toBe(true)
    expect((sent as FormData).get("caseId")).toBe("case-energy-1")
    expect((sent as FormData).get("locale")).toBe("bg")
    expect((sent as FormData).get("postcode")).toBe("80331")
    expect((sent as FormData).get("annualConsumption")).toBe("2500")
  })
})

describe("CostReductionCard UI", () => {
  it("starts with step 1 choices and urgency", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="bg">
        <CostReductionCard profile={profile} />
      </LanguageProvider>,
    )
    expect(html).toContain(bg.chat.costReduction.title)
    expect(html).toContain(bg.chat.costReduction.step1Title)
    expect(html).toContain("Ток")
    expect(html).toContain(bg.chat.costReduction.urgentNotice)
    expect(html).toContain(bg.chat.costReduction.next)
  })

  it("prefills the contact step from the profile and renders required consent", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="de">
        <CostReductionCard profile={profile} initialStep={4} />
      </LanguageProvider>,
    )
    expect(html).toMatch(/<input[^>]*value="Ana"/)
    expect(html).toMatch(/<input[^>]*value="Petrova"/)
    expect(html).toMatch(/<input[^>]*type="email"[^>]*value="ana@example\.de"/)
    expect(html).toContain(de.chat.costReduction.consent)
    expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*required/)
  })

  it("offers to use a saved contract in step 2", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="bg">
        <CostReductionCard
          profile={profile}
          initialStep={2}
          savedContract={{ provider: "Stadtwerke GmbH", contractNumber: "V-9" }}
        />
      </LanguageProvider>,
    )
    expect(html).toContain(bg.chat.costReduction.useSavedContract)
    expect(html).toContain(bg.chat.costReduction.addDocument)
  })
})
