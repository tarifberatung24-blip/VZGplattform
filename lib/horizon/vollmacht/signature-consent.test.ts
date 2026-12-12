import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { vollmachtCopy, vollmachtSignatureConsent } from "./copy"

const root = process.cwd()
const signRoute = readFileSync(join(root, "app/api/vollmacht/documents/[id]/sign/route.ts"), "utf8").replace(/\r\n/g, "\n")
const form = readFileSync(join(root, "components/vollmacht/vollmacht-center.tsx"), "utf8").replace(/\r\n/g, "\n")

describe("Vollmacht signature consent localization", () => {
  it.each(["bg", "de"] as const)("uses the same %s consent text in the UI, PDF evidence and database", (locale) => {
    const consent = vollmachtSignatureConsent(locale)
    expect(consent.text).toBe(vollmachtCopy[locale].consent)
    expect(consent.version).toBe(`vollmacht-consent-${locale}-v2`)
    expect(form).toContain("{signatureConsent.text}")
    expect(signRoute).toContain("      consentText,\n      consentVersion,")
    expect(signRoute).toContain("p_consent_text: consentText")
    expect(signRoute).toContain("p_consent_version: consentVersion")
  })
})
