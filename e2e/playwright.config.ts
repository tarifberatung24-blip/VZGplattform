/**
 * Playwright Configuration for VZGplattform E2E Tests
 *
 * This configuration is used for end-to-end testing of the HORIZON by VZG platform.
 * Tests run against a configurable base URL (default: http://localhost:3000).
 *
 * @see https://playwright.dev/docs/test-configuration
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.test.ts',
  fullyParallel: true,
  workers: process.env.CI ? 4 : 1,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],
  timeout: 30000,
  expect: {
    timeout: 5000,
  },
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    actionTimeout: 10000,
    navigationTimeout: 30000,
    // Locale - tests run in Bulgarian (bg) locale by default,
    // but can be overridden per test
    locale: 'bg',
  },
  projects: [
    {
      name: 'Chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'Firefox',
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'WebKit',
      use: {
        ...devices['Desktop Safari'],
        viewport: { width: 1280, height: 720 },
      },
    },
  ],

  // Install browsers if not already installed:
  // npx playwright install
  // npx playwright install-deps
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    cwd: '/workspaces/VZGplattform',
    env: {
      ...process.env,
      // Ensure we use Bulgarian locale for tests
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
    },
    // Skip network intercepts that would be blocked without Supabase
    // These are set per-test as needed
  },
});