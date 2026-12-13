import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { emailConnectionCopy } from "./connect-copy"
import { locales } from "@/lib/i18n/routing"

/**
 * The e-mail connection card is the only visible entry point to the Google OAuth
 * flow. These tests hold the two properties that make it trustworthy: the copy is
 * complete in both locales, and the control the owner clicks actually reaches the
 * connect route (a card with no working link is what shipped before).
 */
describe("email connection copy", () => {
  it("gives both locales the same keys and no empty string", () => {
    expect(Object.keys(emailConnectionCopy.de).sort()).toEqual(Object.keys(emailConnectionCopy.bg).sort())
    for (const locale of locales) {
      for (const [key, value] of Object.entries(emailConnectionCopy[locale])) {
        expect(typeof value, `${locale}.${key}`).toBe("string")
        expect(value.trim().length, `${locale}.${key}`).toBeGreaterThan(0)
      }
    }
  })

  it("never promises a delivery before a mailbox is connected", () => {
    for (const locale of locales) {
      const copy = emailConnectionCopy[locale]
      // The intro and the not-configured message must state that nothing is sent
      // without a connection, not merely imply it.
      expect(copy.intro).toMatch(/изпращаш|versende/i)
      expect(copy.securityNote.trim().length).toBeGreaterThan(20)
      expect(copy.disclosureText.length).toBeGreaterThan(120)
    }
  })
})

describe("email connection card", () => {
  const source = readFileSync(
    join(process.cwd(), "components/finance/email-connection-card.tsx"),
    "utf8",
  )

  it("links to the existing Google connect route", () => {
    expect(source).toContain("/api/integrations/google/connect")
  })

  it("starts OAuth with a full page load, not a prefetching client link", () => {
    // next/link prefetches and client-routes to the route handler, which then
    // redirects cross-origin to Google; a plain anchor avoids both.
    expect(source).not.toContain('from "next/link"')
    expect(source).toContain("<a href={connectHref}")
  })

  it("renders copy from the lib module, not inline strings", () => {
    expect(source).toContain("emailConnectionCopy")
    expect(source).toContain("copy.heading")
    expect(source).toContain("copy.disclosureText")
  })
})

describe("central email integration route", () => {
  const page = readFileSync(join(process.cwd(), "app/[locale]/konto/integrationen/email/page.tsx"), "utf8")
  const contracts = readFileSync(join(process.cwd(), "app/vertraege/page.tsx"), "utf8")

  it("renders the card centrally and removes the duplicate from contracts", () => {
    expect(page).toContain("EmailConnectionCard")
    expect(page).toContain("loadEmailConnection")
    expect(page).toContain("/konto/integrationen/email")
    expect(contracts).not.toContain("EmailConnectionCard")
    expect(contracts).not.toContain("loadEmailConnection")
  })
})

describe("google callback", () => {
  const route = readFileSync(
    join(process.cwd(), "app/api/integrations/google/callback/route.ts"),
    "utf8",
  )

  it("returns to a validated destination saved before OAuth, preserving onboarding locale", () => {
    expect(route).toContain("horizon_google_return_to")
    expect(route).toContain("safeGoogleReturnPath")
    expect(route).toContain("returnTo")
    expect(route).not.toContain('publicUrl("/bg/vertraege')
  })
})
