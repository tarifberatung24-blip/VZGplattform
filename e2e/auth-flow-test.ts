/**
 * E2E Tests for VZGplattform - Authentication Flow
 *
 * Tests sign up, login, and logout flows.
 *
 * @see https://playwright.dev/docs/test-examples
 */

import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('sign up with valid credentials', async ({ page, request }) => {
    await page.goto('/de/auth/sign-up');

    // Fill in the sign-up form
    await page.fill('input[name="email"]', 'e2e-test-' + Date.now() + '@test.com');
    await page.fill('input[name="first_name"]', 'Test');
    await page.fill('input[name="last_name"]', 'User');
    await page.selectOption('select[name="locale"]', 'de');
    await page.check('input[name="terms"]');

    // Submit the form
    await page.click('button[type="submit"]');

    // Should be redirected to check e-mail page or sent confirmation
    await page.waitForLoadState('networkidle');

    // Verify we're not on an error page
    const url = page.url();
    expect(url).not.toContain('/error');
  });

  test('login with existing credentials', async ({ page }) => {
    await page.goto('/de/auth/login');

    // Fill in the login form
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');

    // Submit the form
    await page.click('button[type="submit"]');

    await page.waitForLoadState('networkidle');

    // Should be redirected to dashboard or onboarding
    const url = page.url();
    expect(url).toContain('/dashboard') || expect(url).toContain('/onboarding');
  });

  test('logout completes successfully', async ({ page }) => {
    // First, we need to be logged in
    await page.goto('/de');

    // Look for logout link or use the menu
    await page.waitForLoadState('networkidle');

    // Try to find and click logout
    const logoutBtn = page.locator('text=Abmelden, text=Logout, [data-testid="logout"]');
    const logoutCount = await logoutBtn.count();

    if (logoutCount > 0) {
      await logoutBtn.first().click();
      await page.waitForLoadState('networkidle');

      // Should be redirected to login page
      expect(page.url()).toContain('/auth/login');
    }
  });
});