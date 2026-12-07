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

/** Detect supported document formats from their binary signatures, never client MIME metadata. */
export function detectCandidateDocumentMime(bytes: Uint8Array): CandidateDocumentMime | null {
  if (bytes.byteLength >= 5 &&
      bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return "application/pdf"
  }
  if (bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg"
  }
  if (bytes.byteLength >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return "image/png"
  }
  return null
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
  "gebaudereinigung",
] as const

export const REGULATED_SECTOR_PAPER_FORMS = [
  {
    key: "nachwg_section_2_1_contract",
    provenance: "nachwg_section_2_1_contract",
    label: "NachwG §2(1) written employment contract",
  },
  {
    key: "schwarzarb_section_2a_notice",
    provenance: "schwarzarb_section_2a_notice",
    label: "SchwarzArbG §2a written ID-carrying notice",
  },
] as const

export type RegulatedSectorPaperFormKey = (typeof REGULATED_SECTOR_PAPER_FORMS)[number]["key"]

export function isRegulatedCandidateSector(role: string, site: string): boolean {
  const haystack = `${role}\n${site}`
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
  return REGULATED_SECTOR_TERMS.some((term) => haystack.includes(term))
}

export function isHumanVerifiedPaperSignature(document: {
  document_kind?: CandidateDocumentKind
  kind?: CandidateDocumentKind
  processing_status: CandidateDocumentStatus
  paper_signed: boolean
  human_verified_by: string | null
  human_verified_at: string | null
}): boolean {
  const kind = document.document_kind ?? document.kind
  return kind === "paper_signature" &&
    document.processing_status === "ready" &&
    document.paper_signed &&
    Boolean(document.human_verified_by) &&
    Boolean(document.human_verified_at)
}

export function hasRequiredRegulatedPaperForms(
  documents: ReadonlyArray<{
    document_kind: CandidateDocumentKind
    processing_status: CandidateDocumentStatus
    paper_signed: boolean
    human_verified_by: string | null
    human_verified_at: string | null
    source_provenance: string
  }>,
): { ok: boolean; missing: RegulatedSectorPaperFormKey[] } {
  const missing = REGULATED_SECTOR_PAPER_FORMS
    .filter((form) => !documents.some((doc) =>
      doc.source_provenance === form.provenance && isHumanVerifiedPaperSignature(doc),
    ))
    .map((form) => form.key)
  return { ok: missing.length === 0, missing }
}
