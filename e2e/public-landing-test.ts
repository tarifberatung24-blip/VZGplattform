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
    // Intercept console messages to capture errors/warnings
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

    // Navigate to the home page
    await page.goto('/');

    // Wait for page to settle
    await page.waitForLoadState('networkidle');

    // Verify page title is visible
    await expect(page).toHaveTitle(/HORIZON/);

    // Check that no critical console errors occurred
    const errorCount = consoleErrors.length;
    console.log(`Console errors on home page: ${errorCount}`);
    console.log(`Console warnings on home page: ${consoleWarnings.length}`);

    // Allow some warnings but not critical errors
    // (We check for specific non-critical patterns)
    const criticalErrors = consoleErrors.filter(
      err => !err.includes('NEXT_PUBLIC') && !err.includes('next-image')
    );

    expect(criticalErrors.length).toBe(0);
  });

  test('legal footer links are accessible', async ({ page }) => {
    await page.goto('/');

    // Wait for page to load
    await page.waitForLoadState('networkidle');

    // Click on legal links in the footer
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

  test('CSP header is present on public pages', async ({ page, request }) => {
    const response = await request.get('/');
    const cspHeader = response.headers()['content-security-policy'];
    console.log('CSP header:', cspHeader ? 'present' : 'missing');

    // CSP should be present on public pages
    expect(cspHeader).toBeDefined();
  });
});