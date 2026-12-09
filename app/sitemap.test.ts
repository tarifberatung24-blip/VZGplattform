import { describe, expect, it } from "vitest"
import sitemap from "./sitemap"
import { isProtectedAppPath } from "@/lib/supabase/auth-routing"
import { SITE_URL } from "@/lib/seo/site"

describe("sitemap", () => {
  const entries = sitemap()
  const urls = entries.map((entry) => entry.url)

  it("lists all four legal pages for both locales", () => {
    for (const path of ["/impressum", "/datenschutz", "/avv", "/subprocessors"]) {
      expect(urls).toContain(`${SITE_URL}/bg${path}`)
      expect(urls).toContain(`${SITE_URL}/de${path}`)
    }
  })

  it("never lists an authenticated route, including Anspruch", () => {
    expect(urls.some((url) => url.includes("/anspruch"))).toBe(false)
    for (const url of urls) {
      expect(isProtectedAppPath(new URL(url).pathname)).toBe(false)
    }
  })

  it("still lists the public service-request and marketing pages for both locales", () => {
    for (const path of ["/anfrage", "/zayavka", "/pricing", "/contact", "/za-nas"]) {
      expect(urls).toContain(`${SITE_URL}/bg${path}`)
      expect(urls).toContain(`${SITE_URL}/de${path}`)
    }
  })
})
