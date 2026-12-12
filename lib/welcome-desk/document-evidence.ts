export type DocumentEvidence = {
  documentId: string
  step: string | null
  uploadedBy: "worker_invite" | "staff" | "unknown"
  uploadedAt: string | null
  sha256Short: string | null
  sizeBytes: number | null
  mime: string | null
  consent: {
    required: boolean
    givenAt: string | null
    version: string | null
  }
  status: string
}

type EvidenceDocument = {
  id: string
  created_at?: unknown
  sha256?: unknown
  size_bytes?: unknown
  mime?: unknown
  status?: unknown
}

type ConsentFact = string | { value?: unknown } | null | undefined

type EvidenceAuditEvent = {
  metadata?: unknown
}

function recordOf(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function parseIsoTimestamp(value: unknown): string | null {
  if (
    typeof value !== "string"
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  ) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  const [year, month, day] = value.slice(0, 10).split("-").map(Number)
  const calendarDate = new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
  return calendarDate === value.slice(0, 10) ? parsed.toISOString() : null
}

function parseConsentFact(value: ConsentFact): { givenAt: string | null; version: string | null } {
  const raw = typeof value === "string" ? value : recordOf(value)?.value
  if (typeof raw !== "string") return { givenAt: null, version: null }
  const separator = raw.indexOf("|")
  if (separator <= 0 || separator === raw.length - 1 || raw.indexOf("|", separator + 1) !== -1) {
    return { givenAt: null, version: null }
  }

  const version = raw.slice(0, separator).trim()
  const givenAt = parseIsoTimestamp(raw.slice(separator + 1))
  if (!version || !givenAt) return { givenAt: null, version: null }
  return { givenAt, version }
}

function metadataForDocument(events: readonly EvidenceAuditEvent[], documentId: string): Record<string, unknown> | null {
  for (const event of events) {
    const metadata = recordOf(event.metadata)
    if (metadata?.document_id === documentId) return metadata
  }
  return null
}

export function buildDocumentEvidence(input: {
  document: EvidenceDocument
  consentFact: ConsentFact
  auditEvents: readonly EvidenceAuditEvent[]
}): DocumentEvidence {
  const metadata = metadataForDocument(input.auditEvents, input.document.id)
  const parsedConsent = parseConsentFact(input.consentFact)
  const uploader = metadata
    ? metadata.actor_type === "worker_invite" && metadata.via === "welcome_desk_invite"
      ? "worker_invite"
      : "staff"
    : "unknown"
  const step = typeof metadata?.step === "string" && metadata.step.trim()
    ? metadata.step.trim()
    : null

  return {
    documentId: input.document.id,
    step,
    uploadedBy: uploader,
    uploadedAt: parseIsoTimestamp(input.document.created_at),
    sha256Short: typeof input.document.sha256 === "string" && input.document.sha256
      ? input.document.sha256.slice(0, 12)
      : null,
    sizeBytes: typeof input.document.size_bytes === "number" && Number.isFinite(input.document.size_bytes)
      ? input.document.size_bytes
      : null,
    mime: typeof input.document.mime === "string" ? input.document.mime : null,
    consent: {
      required: step === "krankenkasse",
      givenAt: parsedConsent.givenAt,
      version: parsedConsent.version,
    },
    status: typeof input.document.status === "string" && input.document.status
      ? input.document.status
      : "UNKNOWN",
  }
}
