/**
 * Playwright configuration for the VZGplattform end-to-end suite.
 *
 * Run from the repo root:  npm run e2e   (== playwright test -c e2e/playwright.config.ts)
 *
 * The suite is READ-ONLY by default. Tests that write data or sign in only run when the
 * matching environment variables are set (see e2e/README.md); otherwise they skip with a reason.
 * Test files are named *.e2e.ts so vitest (which collects *.test.ts / *.spec.ts) never loads them.
 */
import { defineConfig, devices } from "playwright/test"

const baseURL = process.env.E2E_BASE_URL?.trim() || "http://localhost:3000"

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.e2e.ts",
  outputDir: "../test-results",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "../playwright-report" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 60_000, // Render free plan cold starts take a while
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
})
