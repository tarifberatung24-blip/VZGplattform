import { z } from "zod"

export const providerCategories = ["energy", "authorities", "telecom", "insurance", "banking", "other"] as const
export type ProviderCategory = (typeof providerCategories)[number]

export const authorityScopes = [
  "provider_information",
  "existing_contract_information",
  "defined_existing_contract_change",
] as const
export type AuthorityScope = (typeof authorityScopes)[number]

const personName = z.string().trim().min(1).max(100)
const optionalShortText = z.string().trim().max(160).optional().default("")
const optionalLongText = z.string().trim().max(600).optional().default("")

export const vollmachtDraftSchema = z.object({
  locale: z.enum(["bg", "de"]),
  templateId: z.string().uuid(),
  providerId: z.string().uuid().nullable().optional().default(null),
  providerCategory: z.enum(providerCategories),
  providerName: z.string().trim().min(1).max(240),
  providerContactEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  representative: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("vzg-consult") }).strict(),
    z.object({
      kind: z.literal("other"),
      firstName: personName,
      lastName: personName,
      organization: optionalShortText,
      address: z.string().trim().min(1).max(300),
      email: z.string().trim().email().max(254),
      phone: z.string().trim().min(5).max(40),
    }).strict(),
  ]),
  customer: z.object({
    firstName: personName,
    lastName: personName,
    birthDate: optionalShortText,
    street: z.string().trim().min(1).max(240),
    postalCode: z.string().trim().min(4).max(12),
    city: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(254),
    customerNumber: optionalShortText,
    contractNumber: optionalShortText,
    meterNumber: optionalShortText,
    maloId: optionalShortText,
    insuranceNumber: optionalShortText,
    propertyAddress: optionalShortText,
    taskDescription: optionalLongText,
    expiryDate: optionalShortText,
    additionalIdentifiers: z.array(z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(160) }).strict()).max(8).default([]),
  }).strict(),
  authorityScope: z.array(z.enum(authorityScopes)).min(1).max(authorityScopes.length),
  mandatePurpose: z.enum(["tarifwechsel", "kuendigung", "auskunft"]).optional(),
}).strict().superRefine((value, context) => {
  if (value.providerCategory !== "energy" && (value.customer.meterNumber || value.customer.maloId || value.customer.propertyAddress)) {
    context.addIssue({ code: "custom", path: ["customer"], message: "Energy identifiers are only valid for energy providers" })
  }
})

export type VollmachtDraftInput = z.infer<typeof vollmachtDraftSchema>

export const vollmachtSignSchema = z.object({
  locale: z.enum(["bg", "de"]),
  reviewedSha256: z.string().regex(/^[a-f0-9]{64}$/),
  signatureName: z.string().trim().min(3).max(201),
  consentConfirmed: z.literal(true),
  signatureConfirmed: z.literal(true),
  signaturePng: z.string().trim().min(32).max(300_000),
  locationConsent: z.boolean().optional().default(false),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracyM: z.number().min(0).max(100000),
  }).strict().optional(),
}).strict().superRefine((value, context) => {
  if (value.location && !value.locationConsent) context.addIssue({ code: "custom", path: ["locationConsent"], message: "Location consent required" })
  if (value.locationConsent && !value.location) context.addIssue({ code: "custom", path: ["location"], message: "Location evidence missing" })
})

export const vollmachtSendSchema = z.object({
  locale: z.enum(["bg", "de"]),
  recipientEmail: z.string().trim().email().max(254),
  recipientSourceUrl: z.string().trim().url().max(2048).refine((value) => value.startsWith("https://")),
  subject: z.string().trim().min(3).max(180),
  body: z.string().trim().min(10).max(6000),
  recipientConfirmed: z.literal(true),
  sendConfirmed: z.literal(true),
}).strict()
