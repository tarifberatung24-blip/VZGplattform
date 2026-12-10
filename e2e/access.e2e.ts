import { expect, test } from "playwright/test"
import { env } from "./helpers"

test.describe("access control (read-only)", () => {
  test("anonymous visitor cannot see /de/admin", async ({ page }) => {
    const response = await page.goto("/de/admin")
    test.skip(response?.status() === 503, "backend (Supabase) is not configured in this environment")
    const url = new URL(page.url())
    const redirectedToLogin = url.pathname.includes("/auth/login")
    const notFound = response?.status() === 404
    expect(redirectedToLogin || notFound, `got ${response?.status()} at ${url.pathname}`).toBe(true)
    // Whatever the answer, admin content must not be rendered.
    await expect(page.getByText(/Admin(istration)?\s+Dashboard|Übersicht/i)).toHaveCount(0)
  })

  test("login page is reachable and offers email + password fields", async ({ page }) => {
    const response = await page.goto("/de/auth/login")
    expect(response?.status()).toBe(200)
    await expect(page.locator("#email")).toBeVisible()
    await expect(page.locator("#password")).toBeVisible()
  })

  test("lead API rejects an empty body (validation only, nothing is stored)", async ({ request }) => {
    const response = await request.post("/api/leads", { data: {} })
    test.skip(response.status() === 503, "backend (Supabase) is not configured in this environment")
    // 429 is acceptable: the durable rate limiter may already have counted earlier requests.
    expect([400, 429]).toContain(response.status())
  })

  test("lead API enforces the 4000-character message limit (nothing is stored)", async ({ request }) => {
    const response = await request.post("/api/leads", {
      data: { name: "E2E", email: "e2e@example.invalid", message: "x".repeat(4001), locale: "de" },
    })
    test.skip(response.status() === 503, "backend (Supabase) is not configured in this environment")
    expect([400, 429]).toContain(response.status())
  })

  test("signed-in non-admin gets 404 on /de/admin", async ({ page }) => {
    test.skip(!env.email || !env.password, "E2E_USER_EMAIL / E2E_USER_PASSWORD not set")
    await page.goto("/de/auth/login")
    await page.locator("#email").fill(env.email)
    await page.locator("#password").fill(env.password)
    await page.locator("form button").first().click()
    await page.waitForURL((url) => !url.pathname.includes("/auth/login"), { timeout: 30_000 })
    const response = await page.goto("/de/admin")
    test.skip(response?.status() !== 404 && !!response?.ok(), "the E2E user is an admin; use a non-admin account for this check")
    expect(response?.status()).toBe(404)
  })
})

test.describe("writes (opt-in)", () => {
  test("a valid lead is accepted", async ({ request }) => {
    test.skip(process.env.E2E_ALLOW_WRITES !== "1", "E2E_ALLOW_WRITES=1 is required: this test stores a row in the leads table")
    const response = await request.post("/api/leads", {
      data: { name: "E2E Test", email: "e2e@example.invalid", message: "Automated end-to-end test. Please ignore.", locale: "de" },
    })
    expect(response.status()).toBe(201)
  })
})
