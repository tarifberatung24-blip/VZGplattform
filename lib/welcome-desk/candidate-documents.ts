export const CANDIDATE_DOCUMENT_KINDS = [
  "cv",
  "identity",
  "qualification",
  "employment_evidence",
  "paper_signature",
  "other",
] as const
export type CandidateDocumentKind = (typeof CANDIDATE_DOCUMENT_KINDS)[number]

export const CANDIDATE_DOCUMENT_STATUSES = [
  "pending_upload",
  "uploaded",
  "ready",
  "failed",
] as const
export type CandidateDocumentStatus = (typeof CANDIDATE_DOCUMENT_STATUSES)[number]

export const CANDIDATE_DOCUMENT_MIMES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const
export type CandidateDocumentMime = (typeof CANDIDATE_DOCUMENT_MIMES)[number]

export const MAX_CANDIDATE_DOCUMENT_BYTES = 10 * 1024 * 1024

export function isCandidateDocumentKind(value: unknown): value is CandidateDocumentKind {
  return typeof value === "string" &&
    (CANDIDATE_DOCUMENT_KINDS as readonly string[]).includes(value)
}

export function isCandidateDocumentMime(value: unknown): value is CandidateDocumentMime {
  return typeof value === "string" &&
    (CANDIDATE_DOCUMENT_MIMES as readonly string[]).includes(value)
}

export function isSha256(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value)
}

const REGULATED_SECTOR_TERMS = [
  "construction",
  "bau",
  "baustelle",
  "hospitality",
  "hotel",
  "restaurant",
  "gastronomie",
  "transport",
  "logistics",
  "spedition",
  "lager",
  "facility",
  "cleaning",
  "reinigung",
  "gebäudereinigung",
] as const

export function isRegulatedCandidateSector(role: string, site: string): boolean {
  const haystack = `${role}\n${site}`
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
  return REGULATED_SECTOR_TERMS.some((term) => haystack.includes(term))
}

export function isHumanVerifiedPaperSignature(document: {
  kind: CandidateDocumentKind
  processing_status: CandidateDocumentStatus
  paper_signed: boolean
  human_verified_by: string | null
  human_verified_at: string | null
}): boolean {
  return document.kind === "paper_signature" &&
    document.processing_status === "ready" &&
    document.paper_signed &&
    Boolean(document.human_verified_by) &&
    Boolean(document.human_verified_at)
}
