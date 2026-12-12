import { describe, expect, it } from "vitest"
import { buildDocumentEvidence } from "./document-evidence"

const document = {
  id: "document-1",
  created_at: "2026-12-10T09:30:00.000Z",
  sha256: "abcdef1234567890",
  size_bytes: 4096,
  mime: "application/pdf",
  status: "UPLOADED",
}

describe("buildDocumentEvidence", () => {
  it("joins matching worker upload evidence without exposing the invite token hash", () => {
    const evidence = buildDocumentEvidence({
      document,
      consentFact: { value: "welcome-desk-art9-v1|2026-12-10T09:25:00.000Z" },
      auditEvents: [{
        metadata: {
          document_id: document.id,
          step: "krankenkasse",
          via: "welcome_desk_invite",
          actor_type: "worker_invite",
          invite_token_hash: "sensitive-hash",
        },
      }],
    })

    expect(evidence).toEqual({
      documentId: "document-1",
      step: "krankenkasse",
      uploadedBy: "worker_invite",
      uploadedAt: document.created_at,
      sha256Short: "abcdef123456",
      sizeBytes: 4096,
      mime: "application/pdf",
      consent: {
        required: true,
        givenAt: "2026-12-10T09:25:00.000Z",
        version: "welcome-desk-art9-v1",
      },
      status: "UPLOADED",
    })
    expect(JSON.stringify(evidence)).not.toContain("sensitive-hash")
    expect(JSON.stringify(evidence)).not.toContain("invite_token_hash")
  })

  it("handles absent or malformed consent and audit evidence without throwing", () => {
    expect(() => buildDocumentEvidence({
      document: { ...document, created_at: "not-a-date", size_bytes: Number.NaN },
      consentFact: { value: "wrong|2026-02-31T12:00:00.000Z" },
      auditEvents: [{ metadata: null }, { metadata: { document_id: "another-document" } }],
    })).not.toThrow()

    expect(buildDocumentEvidence({
      document: { ...document, created_at: "not-a-date", size_bytes: Number.NaN },
      consentFact: { value: "wrong|2026-02-31T12:00:00.000Z" },
      auditEvents: [{ metadata: null }, { metadata: { document_id: "another-document" } }],
    })).toMatchObject({
      uploadedBy: "unknown",
      uploadedAt: null,
      sizeBytes: null,
      consent: { required: false, givenAt: null, version: null },
    })
  })

  it("labels a matching non-invite intake event as staff", () => {
    expect(buildDocumentEvidence({
      document,
      consentFact: null,
      auditEvents: [{ metadata: { document_id: document.id, step: "anmeldung" } }],
    })).toMatchObject({ uploadedBy: "staff", step: "anmeldung" })
  })
})
