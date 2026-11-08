import { describe, expect, it } from "vitest"
import { createUnconfiguredSentinelSnapshot, SENTINEL_VERSION } from "./contract"

describe("SENTINEL read-only contract", () => {
  it("starts fail-closed without a configured connector", () => {
    const snapshot = createUnconfiguredSentinelSnapshot()
    expect(snapshot.version).toBe(SENTINEL_VERSION)
    expect(snapshot.mode).toBe("read_only")
    expect(snapshot.connector.status).toBe("not_configured")
    expect(snapshot.connector.scopes).toEqual([])
    expect(snapshot.evidence.sourceCount).toBe(0)
    expect(snapshot.findings).toEqual([])
  })

  it("cannot advertise external writes or autonomous remediation", () => {
    const snapshot = createUnconfiguredSentinelSnapshot()
    expect(snapshot.controls.externalWrites).toBe(false)
    expect(snapshot.controls.autonomousRemediation).toBe(false)
  })
})
