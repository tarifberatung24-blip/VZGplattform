import { describe, expect, it } from "vitest"
import { siteCopy } from "./pilot-copy"

describe("invite revoke copy (audit L3)", () => {
  it.each(["revokeLink", "revokeTitle", "revokeBody", "revokeConfirm", "revokeCancel", "revoked"] as const)("has %s in BG and DE", (key) => {
    expect(siteCopy.bg[key].length).toBeGreaterThan(0)
    expect(siteCopy.de[key].length).toBeGreaterThan(0)
  })
})
