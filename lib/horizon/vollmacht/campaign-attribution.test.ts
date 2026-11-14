import { describe, expect, it } from "vitest"
import { campaignAttributionFromMetadata, campaignAttributionFromParams, campaignMetadataFromParams } from "./campaign-attribution"

describe("Vollmacht campaign attribution", () => {
  it("keeps safe campaign identifiers and maps referral groups", () => {
    const params = new URLSearchParams("utm_source=eve_fb&utm_medium=community&utm_campaign=de-2026&utm_content=post.a&ref_group=group_17")
    expect(campaignAttributionFromParams(params)).toEqual({
      utm_source: "eve_fb",
      utm_medium: "community",
      utm_campaign: "de-2026",
      utm_content: "post.a",
      referral_group: "group_17",
    })
  })

  it("drops free-form values that could contain personal data", () => {
    const params = new URLSearchParams("utm_source=person%40example.com&utm_campaign=community%20group&ref_group=valid-id")
    expect(campaignAttributionFromParams(params)).toEqual({
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      utm_content: null,
      referral_group: "valid-id",
    })
  })

  it("round-trips only the Vollmacht metadata namespace", () => {
    const params = new URLSearchParams("utm_source=eve_fb&ref_group=group_17")
    const metadata = campaignMetadataFromParams(params)
    expect(metadata).toEqual({ vollmacht_utm_source: "eve_fb", vollmacht_ref_group: "group_17" })
    expect(campaignAttributionFromMetadata(metadata)).toEqual(campaignAttributionFromParams(params))
    expect(campaignAttributionFromMetadata({ email: "private@example.com" }).utm_source).toBeNull()
  })
})
