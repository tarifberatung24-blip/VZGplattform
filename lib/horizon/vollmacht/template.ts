import "server-only"
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import fontkit from "@pdf-lib/fontkit"
import { PDFDocument, rgb } from "pdf-lib"
import type { VollmachtDraftInput } from "./schema"
import { createRepresentativeSnapshot } from "./representatives"

export type ApprovedTemplate = {
  id: string
  template_key: string
  version: number
  legal_text: string
  authority_scope: string[]
  review_status: string
  approved_at: string | null
  expires_at: string | null
}

const scopeText: Record<string, string> = {
  provider_information: "Auskünfte einholen und mit der Stelle kommunizieren.",
  existing_contract_information: "Informationen zu bestehenden Verträgen erhalten.",
  defined_existing_contract_change: "Eine zuvor konkret bezeichnete Änderung eines bestehenden Vertrags anfragen.",
}

async function embedNotoSans(pdf: PDFDocument) {
  pdf.registerFontkit(fontkit)
  const bytes = await readFile(join(process.cwd(), "public/fonts/NotoSans-Variable.ttf"))
  return pdf.embedFont(bytes, { subset: true })
}

export function germanSigningDate(date: Date): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    dateStyle: "long",
    timeStyle: "short",
  }).format(date)
}

export function renderLockedLegalText(template: ApprovedTemplate, input: VollmachtDraftInput, signedAt?: Date): string {
  if (template.review_status !== "approved" || !template.approved_at) throw new Error("template_not_approved")
  if (template.expires_at && Date.parse(template.expires_at) <= Date.now()) throw new Error("template_expired")
  if (input.authorityScope.some((scope) => !template.authority_scope.includes(scope))) throw new Error("scope_not_approved")
  const representative = createRepresentativeSnapshot(input.representative)
  if (!representative) throw new Error("representative_invalid")
  const values: Record<string, string> = {
    PROVIDER_NAME: input.providerName,
    CUSTOMER_NAME: `${input.customer.firstName} ${input.customer.lastName}`,
    CUSTOMER_FIRST_NAME: input.customer.firstName,
    CUSTOMER_LAST_NAME: input.customer.lastName,
    CUSTOMER_ADDRESS: `${input.customer.street}, ${input.customer.postalCode} ${input.customer.city}`,
    CUSTOMER_EMAIL: input.customer.email,
    CUSTOMER_BIRTH_DATE: input.customer.birthDate || "—",
    REPRESENTATIVE_NAME: representative.name,
    REPRESENTATIVE_ORGANIZATION: representative.organization ?? "—",
    REPRESENTATIVE_ADDRESS: representative.address,
    SIGNING_DATE: signedAt ? germanSigningDate(signedAt) : "[wird bei der Unterschrift eingetragen]",
    AUTHORITY_SCOPE: input.authorityScope.map((scope) => scopeText[scope]).join("\n"),
    CUSTOMER_NUMBER: input.customer.customerNumber || "—",
    CONTRACT_NUMBER: input.customer.contractNumber || "—",
    METER_NUMBER: input.customer.meterNumber || "—",
    MALO_ID: input.customer.maloId || "—",
    INSURANCE_NUMBER: input.customer.insuranceNumber || "—",
    PROPERTY_ADDRESS: input.customer.propertyAddress || "—",
    TASK_DESCRIPTION: input.customer.taskDescription || "—",
    EXPIRY_DATE: input.customer.expiryDate || "—",
  }
  return template.legal_text.replace(/\{\{([A-Z_]+)\}\}/g, (placeholder, key: string) => {
    if (!(key in values)) throw new Error("template_placeholder_not_supported")
    return values[key]
  })
}

function wrapText(text: string, maxChars = 88): string[] {
  const result: string[] = []
  for (const paragraph of text.split("\n")) {
    if (!paragraph) { result.push(""); continue }
    let line = ""
    for (const word of paragraph.split(/\s+/)) {
      if (line && `${line} ${word}`.length > maxChars) {
        result.push(line)
        line = word
      } else {
        line = line ? `${line} ${word}` : word
      }
    }
    if (line) result.push(line)
  }
  return result
}

export async function createVollmachtPdf(input: {
  title: string
  provider: string
  customerName: string
  customerAddress: string
  customerEmail: string
  birthDate?: string
  customerIdentifiers: readonly { label: string; value: string }[]
  representativeName: string
  representativeOrganization: string | null
  representativeAddress: string
  representativeEmail: string
  representativePhone: string
  legalText: string
  documentReference: string
  isDraft?: boolean
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(input.title)
  pdf.setSubject("HORIZON Vollmacht – Dokument zur persönlichen Prüfung")
  pdf.setProducer("HORIZON by VZG")
  const font = await embedNotoSans(pdf)
  const bold = font
  let page = pdf.addPage([595.28, 841.89])
  let y = 790
  const margin = 52
  const addLine = (text: string, options: { size?: number; isBold?: boolean; color?: ReturnType<typeof rgb> } = {}) => {
    const size = options.size ?? 10
    if (y < 62) { page = pdf.addPage([595.28, 841.89]); y = 790 }
    page.drawText(text, { x: margin, y, size, font: options.isBold ? bold : font, color: options.color ?? rgb(0.12, 0.16, 0.23), maxWidth: 490 })
    y -= size + 8
  }

  addLine(input.title, { size: 19, isBold: true })
  if (input.isDraft) addLine("ENTWURF – NICHT UNTERSCHRIEBEN", { size: 10, isBold: true, color: rgb(0.62, 0.34, 0.12) })
  y -= 8
  addLine(`Empfänger: ${input.provider}`, { size: 10, isBold: true })
  addLine("Vollmachtgeber/in", { size: 11, isBold: true })
  addLine(`Name: ${input.customerName}`)
  addLine(`Anschrift: ${input.customerAddress}`)
  addLine(`E-Mail: ${input.customerEmail}`)
  if (input.birthDate) addLine(`Geburtsdatum: ${input.birthDate}`)
  for (const identifier of input.customerIdentifiers) addLine(`${identifier.label}: ${identifier.value}`)
  y -= 4
  addLine("Bevollmächtigte Person", { size: 11, isBold: true })
  addLine(`Name: ${input.representativeName}`)
  if (input.representativeOrganization) addLine(`Organisation: ${input.representativeOrganization}`)
  addLine(`Anschrift: ${input.representativeAddress}`)
  addLine(`E-Mail: ${input.representativeEmail}`)
  addLine(`Telefon: ${input.representativePhone}`)
  y -= 10
  for (const line of wrapText(input.legalText)) addLine(line, { size: 10 })
  y -= 14
  addLine(`Dokumentreferenz: ${input.documentReference}`, { size: 8 })
  const bytes = await pdf.save()
  return bytes
}

export async function appendSignatureEvidencePdf(bytes: Uint8Array, input: {
  name: string
  signingDate: string
  consentText: string
  consentVersion: string
  documentReference: string
  reviewedDraftSha256: string
  signaturePng?: Uint8Array
  method?: "simple_electronic" | "wet_ink"
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes)
  const font = await embedNotoSans(pdf)
  const bold = font
  const page = pdf.addPage([595.28, 841.89])
  const margin = 52
  let y = 790
  const write = (text: string, isBold = false, size = 10) => {
    page.drawText(text, { x: margin, y, size, font: isBold ? bold : font, color: rgb(0.12, 0.16, 0.23), maxWidth: 490 })
    y -= size + 8
  }
  write("Elektronischer Signatur- und Nachweisvermerk", true, 16)
  write("Einfache elektronische Signatur (keine qualifizierte elektronische Signatur).", true, 11)
  if (input.method === "wet_ink") write("Alternativweg: hochgeladene Papierfassung.", false, 10)
  write(`Dokumentreferenz: ${input.documentReference}`, false, 9)
  write(`SHA-256 des geprüften Entwurfs: ${input.reviewedDraftSha256}`, false, 8)
  write(`Unterzeichnende Person: ${input.name}`, true, 11)
  write(`Unterzeichnungszeit (Europe/Berlin): ${input.signingDate}`, false, 10)
  if (input.signaturePng) {
    const image = await pdf.embedPng(input.signaturePng)
    const width = Math.min(220, image.width)
    const height = width * (image.height / image.width)
    y -= 8
    page.drawImage(image, { x: margin, y: y - height, width, height })
    y -= height + 16
  }
  y -= 8
  write("Erklärter Wille", true, 11)
  for (const line of wrapText(input.consentText)) write(line, false, 10)
  y -= 8
  write(`Einwilligungsversion: ${input.consentVersion}`, false, 9)
  return pdf.save()
}

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}
