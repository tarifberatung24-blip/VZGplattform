/**
 * Customer-facing Vollmacht rules that sit on the existing center.
 *
 * The signed PDF stays a German document. The signature here is an einfache
 * elektronische Signatur: a drawn mark, the typed name, a timestamp and the
 * request's IP and user agent. It is not a qualified electronic signature.
 */

export const MANDATE_PURPOSES = ["tarifwechsel", "kuendigung", "auskunft"] as const
export type MandatePurpose = (typeof MANDATE_PURPOSES)[number]

export const VOLLMACHT_STATUSES = ["draft", "signed", "revoked", "expired"] as const
export type VollmachtStatus = (typeof VOLLMACHT_STATUSES)[number]

export const SIGNATURE_METHODS = ["simple_electronic", "wet_ink"] as const
export type SignatureMethod = (typeof SIGNATURE_METHODS)[number]

export const SES_LABEL = "Einfache elektronische Signatur (keine qualifizierte elektronische Signatur)."

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
export const MAX_SIGNATURE_PNG_BYTES = 200_000

export function isMandatePurpose(value: unknown): value is MandatePurpose {
  return typeof value === "string" && (MANDATE_PURPOSES as readonly string[]).includes(value)
}

export function mandatePurposeLine(purpose: MandatePurpose): string {
  if (purpose === "tarifwechsel") return "Zweck: Tarifwechsel beim genannten Anbieter."
  if (purpose === "kuendigung") return "Zweck: Kündigung beim genannten Anbieter."
  return "Zweck: Auskunft beim genannten Versicherer, bei der Krankenkasse oder beim Energieversorger."
}

export function withMandatePurpose(legalText: string, purpose: MandatePurpose): string {
  return `${legalText.trim()}\n\n${mandatePurposeLine(purpose)}`
}

export type DrawnSignature = { bytes: Uint8Array; sha256: string }

export function parseDrawnSignature(dataUrl: string, sha256Hex: (bytes: Uint8Array) => string): DrawnSignature | null {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl.trim())
  if (!match) return null
  let bytes: Uint8Array
  try {
    bytes = Uint8Array.from(Buffer.from(match[1], "base64"))
  } catch {
    return null
  }
  if (bytes.byteLength < PNG_MAGIC.length || bytes.byteLength > MAX_SIGNATURE_PNG_BYTES) return null
  if (!PNG_MAGIC.every((byte, index) => bytes[index] === byte)) return null
  return { bytes, sha256: sha256Hex(bytes) }
}

export type SignatureEvidence = {
  method: "simple_electronic"
  label: typeof SES_LABEL
  name: string
  imageSha256: string
  signedAt: string
  ip: string | null
  userAgent: string
}

export function buildSimpleSignatureEvidence(input: {
  name: string
  imageSha256: string
  signedAt: Date
  ip: string | null
  userAgent: string
}): SignatureEvidence | null {
  const name = input.name.trim().replace(/\s+/g, " ")
  if (name.length < 3 || name.length > 201) return null
  if (!/^[a-f0-9]{64}$/.test(input.imageSha256)) return null
  return {
    method: "simple_electronic",
    label: SES_LABEL,
    name,
    imageSha256: input.imageSha256,
    signedAt: input.signedAt.toISOString(),
    ip: input.ip,
    userAgent: input.userAgent.slice(0, 500),
  }
}

export function effectiveStatus(input: { status: string; expiryDate: string | null }, now = new Date()): VollmachtStatus | "unknown" {
  if (input.status === "revoked" || input.status === "draft" || input.status === "expired") return input.status
  if (input.status !== "signed") return "unknown"
  const expiry = parseGermanDate(input.expiryDate)
  if (expiry && expiry.getTime() < startOfUtcDay(now)) return "expired"
  return "signed"
}

function parseGermanDate(value: string | null): Date | null {
  if (!value) return null
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value.trim())
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1])))
  if (Number.isNaN(date.getTime())) return null
  return date
}

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

export function canRevoke(status: string): boolean {
  return status === "signed"
}

export function revocationRecord(input: { documentId: string; ownerId: string; actorId: string; at: Date }): {
  eventType: "revoked"
  documentId: string
  ownerId: string
  actorId: string
  at: string
} | null {
  if (!input.documentId || !input.ownerId || !input.actorId) return null
  return {
    eventType: "revoked",
    documentId: input.documentId,
    ownerId: input.ownerId,
    actorId: input.actorId,
    at: input.at.toISOString(),
  }
}

export function canMarkReadyToSend(input: { status: string; providerName: string; sendStatus: string }): boolean {
  return input.status === "signed" && input.providerName.trim().length > 0 && input.sendStatus === "not_sent"
}
