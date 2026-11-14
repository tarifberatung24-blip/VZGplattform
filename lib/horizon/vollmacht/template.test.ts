import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
import { PDFDocument } from "pdf-lib"
import { createVollmachtPdf, germanSigningDate, renderLockedLegalText } from "./template"
import type { VollmachtDraftInput } from "./schema"

const input: VollmachtDraftInput = {
  locale: "bg",
  templateId: "a5d6b56d-e1bc-4b52-9f69-72c9a75b7439",
  providerId: null,
  providerCategory: "energy",
  providerName: "Stadtwerke München",
  providerContactEmail: "",
  representative: { kind: "vzg-consult" },
  customer: {
    firstName: "Мария",
    lastName: "Иванова",
    birthDate: "01.01.1990",
    street: "Musterstraße 12",
    postalCode: "12345",
    city: "Berlin",
    email: "maria@example.de",
    customerNumber: "K-123",
    contractNumber: "V-456",
    meterNumber: "Z-789",
    maloId: "DE0000000000000000000000000000001",
    insuranceNumber: "",
    propertyAddress: "",
    taskDescription: "",
    expiryDate: "",
    additionalIdentifiers: [],
  },
  authorityScope: ["provider_information"],
}

const template = {
  id: input.templateId,
  template_key: "energy-provider-v1",
  version: 1,
  legal_text: "{{CUSTOMER_NAME}} bevollmächtigt {{REPRESENTATIVE_NAME}} gegenüber {{PROVIDER_NAME}}. Umfang: {{AUTHORITY_SCOPE}} Datum: {{SIGNING_DATE}}",
  authority_scope: ["provider_information"],
  review_status: "approved",
  approved_at: "2026-01-01T00:00:00.000Z",
  expires_at: null,
}

describe("Vollmacht template and PDF", () => {
  it("renders only registered placeholders and uses a Berlin-local signing date", () => {
    const date = new Date("2026-12-31T23:30:00.000Z")
    const text = renderLockedLegalText(template, input, date)
    expect(text).toContain("Мария Иванова")
    expect(text).toContain("Vilislav Gitsov")
    expect(text).toContain("Stadtwerke München")
    expect(text).toContain("1. Januar 2027")
    expect(text).not.toContain("{{")
    expect(germanSigningDate(date)).toContain("1. Januar 2027")
  })

  it("renders the owner's digitized template placeholders and rejects unknown ones", () => {
    const ownerTemplate = {
      ...template,
      legal_text: [
        "Geburtsdatum: {{CUSTOMER_BIRTH_DATE}}",
        "Anschrift: {{CUSTOMER_ADDRESS}}",
        "Objekt: {{PROPERTY_ADDRESS}}",
        "Zählernummer: {{METER_NUMBER}}",
        "Marktlokation: {{MALO_ID}}",
        "Versichertennummer: {{INSURANCE_NUMBER}}",
        "Angelegenheit: {{TASK_DESCRIPTION}}",
        "Gültig bis: {{EXPIRY_DATE}}",
        "Organisation: {{REPRESENTATIVE_ORGANIZATION}}",
      ].join("\n"),
    }
    const text = renderLockedLegalText(ownerTemplate, input, new Date("2026-01-01T00:00:00.000Z"))
    expect(text).toContain("Geburtsdatum: 01.01.1990")
    expect(text).toContain("Objekt: —")
    expect(text).toContain("Zählernummer: Z-789")
    expect(text).toContain("Organisation: VZG CONSULT")
    expect(text).not.toContain("{{")
    expect(() => renderLockedLegalText({ ...template, legal_text: "{{NOT_SUPPORTED}}" }, input)).toThrow("template_placeholder_not_supported")
  })

  it("refuses unreviewed templates and out-of-scope powers", () => {
    expect(() => renderLockedLegalText({ ...template, review_status: "draft", approved_at: null }, input)).toThrow("template_not_approved")
    expect(() => renderLockedLegalText({ ...template, authority_scope: [] }, input)).toThrow("scope_not_approved")
  })

  it("embeds Bulgarian names in a valid private PDF", async () => {
    const legalText = renderLockedLegalText(template, input)
    const bytes = await createVollmachtPdf({
      title: "Vollmacht",
      provider: input.providerName,
      customerName: `${input.customer.firstName} ${input.customer.lastName}`,
      customerAddress: `${input.customer.street}, ${input.customer.postalCode} ${input.customer.city}`,
      customerEmail: input.customer.email,
      birthDate: input.customer.birthDate,
      customerIdentifiers: [{ label: "Kundennummer", value: input.customer.customerNumber ?? "" }],
      representativeName: "Vilislav Gitsov",
      representativeOrganization: "VZG CONSULT",
      representativeAddress: "Hospitalstraße 30, 66798 Wallerfangen",
      representativeEmail: "vilstar@yahoo.com",
      representativePhone: "015750171967",
      legalText,
      documentReference: "HZN-TEST1234",
      isDraft: true,
    })
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-")
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(0)
  })
})
