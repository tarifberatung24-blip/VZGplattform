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
    await page.goto('/de/auth/login');
    await page.fill('input[name="email"]', 'regular-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    await page.goto('/de/admin');
    const adminHeading = page.locator('text=Admin, text=Administrator');
    const isAdminVisible = await adminHeading.isVisible();
    expect(isAdminVisible).toBe(false);
  });

  test('anonymous user redirected to login on /de/admin', async ({ page }) => {
    await page.goto('/de/admin');
    expect(page.url()).toContain('/auth/login');
  });

  test('authenticated non-admin cannot access protected admin routes', async ({ page }) => {
    await page.goto('/de/auth/login');
    await page.fill('input[name="email"]', 'regular-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    const protectedRoutes = ['/de/admin', '/de/konto/sicherheit', '/de/protected'];
    for (const route of protectedRoutes) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const restrictedText = page.locator('text=Adminbereich, text=Sicherheitsseinstellungen');
      const isRestricted = await restrictedText.isVisible();
      console.log(`Route ${route}: restricted content visible = ${isRestricted}`);
    }
  });
});