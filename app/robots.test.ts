import { describe, expect, it } from "vitest"
import robots from "./robots"
import { SITE_URL } from "@/lib/seo/site"

describe("robots", () => {
  const rules = robots().rules
  const rule = Array.isArray(rules) ? rules[0] : rules
  const disallow = rule?.disallow

  it("points at the sitemap", () => {
    expect(robots().sitemap).toBe(`${SITE_URL}/sitemap.xml`)
  })

  it("disallows login and other auth routes with and without a locale prefix", () => {
    expect(disallow).toEqual(expect.arrayContaining([
      "/auth/",
      "/bg/auth/",
      "/de/auth/",
      "/anspruch",
      "/bg/anspruch",
      "/de/anspruch",
      "/dashboard",
      "/bg/dashboard",
      "/de/dashboard",
    ]))
  })

  it("does not need a locale prefix on API routes, which are not localized", () => {
    expect(disallow).toContain("/api/")
    expect(disallow).not.toContain("/bg/api/")
  })
})
