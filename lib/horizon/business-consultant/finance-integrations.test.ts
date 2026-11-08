import { describe, expect, it } from "vitest"
import {
  FINANCE_PROVIDERS,
  getFinanceProvider,
  initialConnectionStatuses,
  isReadOnlyCapability,
  READ_ONLY_CAPABILITIES,
} from "./finance-integrations"

/**
 * The integration registry must be read-only by construction. These tests pin
 * that: no provider declares a writable capability, the capability guard rejects
 * anything outside the read-only list, and an unconnected provider reports
 * `not_connected` rather than an empty success.
 */

describe("finance integration registry", () => {
  it("declares only read-only capabilities", () => {
    for (const provider of FINANCE_PROVIDERS) {
      for (const capability of provider.capabilities) {
        expect(isReadOnlyCapability(capability)).toBe(true)
      }
    }
  })

  it("marks every provider read-only and owner-consented", () => {
    for (const provider of FINANCE_PROVIDERS) {
      expect(provider.readOnly).toBe(true)
      expect(provider.consentOwner).toBe("user")
    }
  })

  it("refuses a writable capability", () => {
    expect(isReadOnlyCapability("write_invoice")).toBe(false)
    expect(isReadOnlyCapability("post_transaction")).toBe(false)
    expect(isReadOnlyCapability("delete_invoice")).toBe(false)
    expect(isReadOnlyCapability(null)).toBe(false)
  })

  it("accepts every declared read-only capability", () => {
    for (const capability of READ_ONLY_CAPABILITIES) {
      expect(isReadOnlyCapability(capability)).toBe(true)
    }
  })

  it("covers the three named systems", () => {
    const ids = FINANCE_PROVIDERS.map((provider) => provider.id)
    expect(ids).toContain("lexware_office")
    expect(ids).toContain("sevdesk")
    expect(ids).toContain("datev")
  })

  it("gives every provider at least one documented failure mode", () => {
    for (const provider of FINANCE_PROVIDERS) {
      expect(provider.failureModes.length).toBeGreaterThan(0)
      expect(provider.failureModes).toContain("not_connected")
    }
  })

  it("reports every provider as not connected by default", () => {
    const statuses = initialConnectionStatuses()
    expect(statuses).toHaveLength(FINANCE_PROVIDERS.length)
    for (const status of statuses) {
      expect(status.state).toBe("not_connected")
      expect(status.reason).toBeNull()
    }
  })

  it("returns null for an unknown provider instead of guessing", () => {
    expect(getFinanceProvider("nonexistent")).toBeNull()
    expect(getFinanceProvider("datev")?.name).toBe("DATEV")
  })
})
