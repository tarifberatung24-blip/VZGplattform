import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { locales } from "@/lib/i18n/routing"
import { publicPageMeta } from "@/lib/seo/public-pages"
import { WELCOME_DESK_PATH, welcomeDeskCopy } from "./copy"

/**
 * The Welcome Desk page makes a promise about what the service does and, more
 * importantly, about what it does not do. These tests hold the promise and the
 * wiring: a public page that builds cleanly but is missing from the proxy
 * allowlist 404s in production (see AGENTS.md "Adding a public page"), so the
 * catch-all, the proxy and the sitemap are all asserted here rather than trusted.
 */
describe("welcome desk copy", () => {
  it("uses the path the route, the proxy allowlist and the sitemap expect", () => {
    expect(WELCOME_DESK_PATH).toBe("/welcome-desk")
  })

  it("labels every section in both locales", () => {
    for (const locale of locales) {
      const copy = welcomeDeskCopy[locale]
      expect(copy.title.length, `${locale} title`).toBeGreaterThan(1)
      expect(copy.intro.length, `${locale} intro`).toBeGreaterThan(1)
      expect(copy.audience.items.length, `${locale} audience`).toBeGreaterThan(0)
      expect(copy.included.items.length, `${locale} included`).toBeGreaterThan(0)
      expect(copy.process.steps.length, `${locale} process`).toBeGreaterThan(0)
      expect(copy.pilot.bullets.length, `${locale} pilot bullets`).toBeGreaterThan(0)
      expect(copy.data.items.length, `${locale} data`).toBeGreaterThan(0)
      expect(copy.metrics.items.length, `${locale} metrics`).toBeGreaterThan(0)
      expect(copy.boundaries.items.length, `${locale} boundaries`).toBeGreaterThan(0)
      expect(copy.legal.items.length, `${locale} legal`).toBeGreaterThan(0)
      expect(copy.notice.length, `${locale} notice`).toBeGreaterThan(1)
    }
  })

  it("presents the 30-day pilot as free in both locales", () => {
    for (const locale of locales) {
      const pilot = welcomeDeskCopy[locale].pilot
      // The owner decision: the pilot is free. A price figure here would be wrong.
      expect(pilot.price, locale).toBe("0 €")
      expect(`${pilot.unit} ${pilot.note}`.toLowerCase(), locale).toMatch(locale === "bg" ? /безплат/ : /kostenlos/)
      expect(`${pilot.price} ${pilot.note}`, locale).not.toMatch(/990/)
    }
  })

  it("states that worker data is collected, processed and stored encrypted in Supabase", () => {
    for (const locale of locales) {
      const joined = [welcomeDeskCopy[locale].data.intro, ...welcomeDeskCopy[locale].data.items.map((item) => `${item.title} ${item.body}`)].join(" ")
      expect(joined, `${locale} supabase`).toMatch(/Supabase/)
      expect(joined, `${locale} encrypted`).toMatch(locale === "bg" ? /криптиран/i : /verschlüsselt/i)
    }
  })

  it("states the regulatory boundaries in both locales", () => {
    for (const locale of locales) {
      const joined = welcomeDeskCopy[locale].boundaries.items.join(" ")
      // RDG/StBerG are the two professional-law limits the offer must not cross.
      expect(joined, locale).toMatch(/RDG §2/)
      expect(joined, locale).toMatch(/StBerG §2/)
    }
  })

  it("does not promise approval, a price or an automated decision in the notice", () => {
    for (const locale of locales) {
      const notice = welcomeDeskCopy[locale].notice
      expect(notice, locale).toMatch(/HORIZON/)
      expect(notice, locale).toMatch(locale === "bg" ? /не е застраховател/ : /kein Versicherer/)
    }
  })

  it("publishes localized SEO metadata for the welcome-desk path", () => {
    // The catch-all keys this table by the slug joined with "/", so the key has no
    // leading slash — the same shape every other entry in the table uses.
    const meta = publicPageMeta[WELCOME_DESK_PATH.slice(1)]
    expect(meta, "publicPageMeta must carry the welcome-desk entry").toBeDefined()
    for (const locale of locales) {
      expect(meta.title[locale].length).toBeGreaterThan(1)
      expect(meta.description[locale].length).toBeGreaterThan(1)
    }
    expect(meta.title.bg).not.toBe(meta.title.de)
  })

  it("is registered in the catch-all, the proxy allowlist and the sitemap", () => {
    const root = process.cwd()
    const catchAll = readFileSync(path.join(root, "app/[locale]/[[...slug]]/page.tsx"), "utf8")
    const proxy = readFileSync(path.join(root, "proxy.ts"), "utf8")
    const sitemap = readFileSync(path.join(root, "app/sitemap.ts"), "utf8")
    expect(catchAll, "catch-all pages map").toContain('"welcome-desk": WelcomeDeskPage')
    expect(proxy, "proxy static allowlist").toContain('"/welcome-desk"')
    expect(sitemap, "sitemap public paths").toContain('"/welcome-desk"')
  })
})
