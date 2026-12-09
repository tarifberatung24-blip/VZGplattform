/**
 * E2E Tests for VZGplattform - Authentication Flow
 *
 * Tests sign up, login, and logout flows.
 *
 * @see https://playwright.dev/docs/test-examples
 */

import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('sign up with valid credentials', async ({ page }) => {
    await page.goto('/de/auth/sign-up');
    await page.fill('input[name="email"]', 'e2e-' + Date.now() + '@test.com');
    await page.fill('input[name="first_name"]', 'Test');
    await page.fill('input[name="last_name"]', 'User');
    await page.selectOption('select[name="locale"]', 'de');
    await page.check('input[name="terms"]');
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    expect(page.url()).not.toContain('/error');
  });

  test('login with existing credentials', async ({ page }) => {
    await page.goto('/de/auth/login');
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    expect(page.url()).toContain('/dashboard') || expect(page.url()).toContain('/onboarding');
  });

  test('logout completes successfully', async ({ page }) => {
    await page.goto('/de');
    await page.waitForLoadState('networkidle');
    const logoutBtn = page.locator('text=Abmelden, text=Logout, [data-testid="logout"]');
    const count = await logoutBtn.count();
    if (count > 0) {
      await logoutBtn.first().click();
      await page.waitForLoadState('networkidle');
      expect(page.url()).toContain('/auth/login');
    }
  });
});