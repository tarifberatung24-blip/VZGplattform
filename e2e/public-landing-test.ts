/**
 * E2E Tests for VZGplattform - Public Landing Page
 *
 * Tests that the public landing page and legal footer links render correctly
 * without console errors, including CSP violations.
 *
 * @see https://playwright.dev/docs/test-examples
 */

import { test, expect } from '@playwright/test';

test.describe('Public Landing Page', () => {
  test('renders home page without console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const consoleWarnings: string[] = [];

    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        } else {
          consoleWarnings.push(msg.text());
        }
      }
    });

    page.on('pageerror', error => {
      consoleErrors.push(error.message);
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveTitle(/HORIZON/);

    const criticalErrors = consoleErrors.filter(
      err => !err.includes('NEXT_PUBLIC') && !err.includes('next-image')
    );

    expect(criticalErrors.length).toBe(0);
  });

  test('legal footer links are accessible', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const legalLinks = [
      { label: 'Impressum', selector: 'a[href*="impressum"]' },
      { label: 'Datenschutz', selector: 'a[href*="datenschutz"]' },
      { label: 'AGB', selector: 'a[href*="agb"]' },
      { label: 'Widerruf', selector: 'a[href*="widerruf"]' },
      { label: 'Affiliate-Hinweis', selector: 'a[href*="affiliate-hinweis"]' },
    ];

    for (const link of legalLinks) {
      await expect(page.locator(link.selector)).toBeVisible();
      await page.locator(link.selector).click();
      await page.waitForLoadState('networkidle');
      await page.goBack();
      await page.waitForLoadState('networkidle');
    }
  });

  test('CSP header is present on public pages', async ({ request }) => {
    const response = await request.get('/');
    const cspHeader = response.headers()['content-security-policy'];
    expect(cspHeader).toBeDefined();
  });
});