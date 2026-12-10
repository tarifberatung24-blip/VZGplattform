import { expect, test } from "playwright/test"
import { watchBrowserErrors } from "./helpers"

const locales = ["de", "bg"] as const
const legalPages = ["impressum", "datenschutz", "avv", "subprocessors"] as const

test.describe("public pages", () => {
  for (const locale of locales) {
    test(`/${locale} renders without console, page or CSP errors`, async ({ page }) => {
      const problems = watchBrowserErrors(page)
      const response = await page.goto(`/${locale}`)
      expect(response?.status()).toBe(200)
      await expect(page.locator("main").first()).toBeVisible()
      await page.waitForLoadState("networkidle").catch(() => undefined)
      expect(problems).toEqual([])
    })

    for (const slug of legalPages) {
      test(`/${locale}/${slug} returns 200 with a heading`, async ({ page }) => {
        const problems = watchBrowserErrors(page)
        const response = await page.goto(`/${locale}/${slug}`)
        expect(response?.status()).toBe(200)
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
        expect(problems).toEqual([])
      })
    }
  }

  test("footer links to the four legal pages", async ({ page }) => {
    await page.goto("/de")
    for (const slug of legalPages) {
      await expect(page.locator(`footer a[href="/de/${slug}"]`).first()).toBeVisible()
    }
  })

  test("Impressum cites § 5 DDG, not TMG, and has no draft banner", async ({ page }) => {
    await page.goto("/de/impressum")
    const text = await page.locator("main").innerText()
    expect(text).toContain("§ 5 DDG")
    expect(text).not.toMatch(/\bTMG\b/)
    expect(text).not.toContain("Entwurf – rechtliche Prüfung ausstehend")
  })

  test("public legal text does not leak technical names", async ({ page }) => {
    for (const slug of legalPages) {
      await page.goto(`/de/${slug}`)
      const text = await page.locator("main").innerText()
      expect(text, slug).not.toMatch(/HORIZON_SMTP|LEAD_NOTIFY|rate_limit_buckets|source-documents/)
    }
  })

  test("unknown localized route answers 404", async ({ request }) => {
    const response = await request.get("/de/this-page-does-not-exist-e2e")
    expect(response.status()).toBe(404)
  })
})
