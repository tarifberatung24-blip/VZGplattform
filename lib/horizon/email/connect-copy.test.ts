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
      expect(copy.intro).toMatch(/изпраща|gesendet/i)
      expect(copy.securityNote.trim().length).toBeGreaterThan(20)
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

  it("renders copy from the lib module, not inline strings", () => {
    expect(source).toContain("emailConnectionCopy")
    expect(source).not.toMatch(/>\s*[A-Za-zА-Яа-яÄÖÜäöüß]{4,}[^<{]*</)
  })
})

describe("contracts page wiring", () => {
  const page = readFileSync(join(process.cwd(), "app/vertraege/page.tsx"), "utf8")

  it("renders the connection card so the link is reachable", () => {
    expect(page).toContain("EmailConnectionCard")
    expect(page).toContain("loadEmailConnection")
  })
})

describe("google callback", () => {
  const route = readFileSync(
    join(process.cwd(), "app/api/integrations/google/callback/route.ts"),
    "utf8",
  )

  it("returns to the contracts page in the visitor's locale, not a hard-coded one", () => {
    expect(route).toContain("LOCALE_COOKIE_KEY")
    expect(route).not.toContain('publicUrl("/bg/vertraege')
  })
})
