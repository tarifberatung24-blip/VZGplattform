export const SENTINEL_VERSION = "0.1.0-readonly"

export type SentinelConnectorStatus = "not_configured" | "connected" | "disabled"

export type SentinelFinding = {
  id: string
  title: string
  severity: "info" | "low" | "medium" | "high" | "critical"
  status: "not_assessed" | "open" | "resolved"
  evidence: string[]
  owner: string | null
}

export type SentinelSnapshot = {
  version: string
  mode: "read_only"
  connector: {
    provider: "microsoft_graph"
    status: SentinelConnectorStatus
    scopes: string[]
    lastSyncAt: string | null
  }
  findings: SentinelFinding[]
  evidence: {
    sourceCount: number
    freshness: "none" | "current" | "stale"
    lastCollectedAt: string | null
  }
  controls: {
    autonomousRemediation: false
    externalWrites: false
    customerDataConfigured: boolean
  }
}

export function createUnconfiguredSentinelSnapshot(): SentinelSnapshot {
  return {
    version: SENTINEL_VERSION,
    mode: "read_only",
    connector: {
      provider: "microsoft_graph",
      status: "not_configured",
      scopes: [],
      lastSyncAt: null,
    },
    findings: [],
    evidence: {
      sourceCount: 0,
      freshness: "none",
      lastCollectedAt: null,
    },
    controls: {
      autonomousRemediation: false,
      externalWrites: false,
      customerDataConfigured: false,
    },
  }
}
