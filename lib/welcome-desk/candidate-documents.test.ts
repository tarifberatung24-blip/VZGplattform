import { describe, expect, it } from "vitest"
import {
  hasRequiredRegulatedPaperForms,
  isHumanVerifiedPaperSignature,
  isRegulatedCandidateSector,
} from "./candidate-documents"

describe("candidate document compliance", () => {
  it("detects regulated sectors by role/site terms", () => {
    expect(isRegulatedCandidateSector("Construction helper", "Berlin")).toBe(true)
    expect(isRegulatedCandidateSector("Kitchen staff", "Hotel Mitte")).toBe(true)
    expect(isRegulatedCandidateSector("Driver", "Logistics hub")).toBe(true)
    expect(isRegulatedCandidateSector("Cleaner", "Facility service")).toBe(true)
    expect(isRegulatedCandidateSector("Office assistant", "HQ")).toBe(false)
  })

  it("accepts only human-verified ready paper signatures", () => {
    expect(isHumanVerifiedPaperSignature({
      document_kind: "paper_signature",
      processing_status: "ready",
      paper_signed: true,
      human_verified_by: "user-1",
      human_verified_at: "2026-12-07T00:00:00Z",
    })).toBe(true)
    expect(isHumanVerifiedPaperSignature({
      document_kind: "paper_signature",
      processing_status: "uploaded",
      paper_signed: true,
      human_verified_by: "user-1",
      human_verified_at: "2026-12-07T00:00:00Z",
    })).toBe(false)
  })

  it("requires both NachwG and SchwarzArbG paper forms for regulated sectors", () => {
    const base = {
      document_kind: "paper_signature" as const,
      processing_status: "ready" as const,
      paper_signed: true,
      human_verified_by: "user-1",
      human_verified_at: "2026-12-07T00:00:00Z",
    }
    const missingBoth = hasRequiredRegulatedPaperForms([])
    expect(missingBoth.ok).toBe(false)
    expect(missingBoth.missing).toEqual([
      "nachwg_section_2_1_contract",
      "schwarzarb_section_2a_notice",
    ])

    const ok = hasRequiredRegulatedPaperForms([
      { ...base, source_provenance: "nachwg_section_2_1_contract" },
      { ...base, source_provenance: "schwarzarb_section_2a_notice" },
    ])
    expect(ok.ok).toBe(true)
    expect(ok.missing).toEqual([])
  })
})
