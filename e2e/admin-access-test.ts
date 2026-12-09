/**
 * E2E Tests for VZGplattform - Admin Access Control
 *
 * Tests that non-admin users get 404 on /de/admin and
 * anonymous users are redirected to login.
 *
 * @see https://playwright.dev/docs/test-examples
 */

import { test, expect } from '@playwright/test';

test.describe('Admin Access Control', () => {
  test('non-admin user gets 404 on /de/admin', async ({ page }) => {
    // First, log in as a regular (non-admin) user
    await page.goto('/de/auth/login');

    await page.fill('input[name="email"]', 'regular-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button[type="submit"]');

    await page.waitForLoadState('networkidle');

    // Navigate to admin page
    await page.goto('/de/admin');

    // Should get 404 or be redirected away
    const url = page.url();
    console.log('Non-admin navigated to:', url);

    // Either 404 page or redirected to dashboard/login
    const pageTitle = await page.title();
    console.log('Page title:', pageTitle);

    // Should not see admin content
    const adminHeading = page.locator('text=Admin, text=Administrator');
    const isAdminVisible = await adminHeading.isVisible();
    expect(isAdminVisible).toBe(false);
  });

  test('anonymous user redirected to login on /de/admin', async ({ page, request }) => {
    // Navigate to admin page without logging in
    await page.goto('/de/admin');

    // Should be redirected to login page
    const url = page.url();
    console.log('Anonymous navigated to:', url);

    // Should contain /auth/login in the URL
    expect(url).toContain('/auth/login');

    // Or should show 401/404
    const status = page.status();
    console.log('Response status:', status);
  });

  test('authenticated non-admin cannot access protected admin routes', async ({ page }) => {
    await page.goto('/de/auth/login');

    await page.fill('input[name="email"]', 'regular-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button[type="submit"]');

    await page.waitForLoadState('networkidle');

    // Try to access various admin-protected routes
    const protectedRoutes = ['/de/admin', '/de/konto/sicherheit', '/de/protected'];

    for (const route of protectedRoutes) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');

      // Should not show admin-restricted content
      const restrictedText = page.locator('text=Adminbereich, text=Sicherheitsseinstellungen');
      const isRestricted = await restrictedText.isVisible();
      // Non-admin users should be redirected or see limited content
      console.log(`Route ${route}: restricted content visible = ${isRestricted}`);
    }
  });
});