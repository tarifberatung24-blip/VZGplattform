export type CampaignAttribution = {
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_content: string | null
  referral_group: string | null
}

const fields = [
  ["utm_source", "utm_source", 100],
  ["utm_medium", "utm_medium", 100],
  ["utm_campaign", "utm_campaign", 160],
  ["utm_content", "utm_content", 160],
  ["ref_group", "referral_group", 160],
] as const

function clean(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null
  const normalized = value.trim()
  if (!normalized || !/^[A-Za-z0-9_.:-]+$/.test(normalized)) return null
  return normalized.slice(0, maxLength)
}

export function campaignAttributionFromParams(params: URLSearchParams): CampaignAttribution {
  return Object.fromEntries(fields.map(([source, target, maxLength]) => [target, clean(params.get(source), maxLength)])) as CampaignAttribution
}

export function campaignAttributionFromMetadata(metadata: unknown): CampaignAttribution {
  const record = metadata && typeof metadata === "object" ? metadata as Record<string, unknown> : {}
  return Object.fromEntries(fields.map(([source, target, maxLength]) => [target, clean(record[`vollmacht_${source}`], maxLength)])) as CampaignAttribution
}

export function campaignMetadataFromParams(params: URLSearchParams): Record<string, string> {
  const attribution = campaignAttributionFromParams(params)
  return Object.fromEntries(Object.entries(attribution).flatMap(([key, value]) => value ? [[`vollmacht_${key === "referral_group" ? "ref_group" : key}`, value]] : []))
}
