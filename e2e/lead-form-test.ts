/**
 * E2E Tests for VZGplattform - Lead Form
 *
 * Tests lead form submission and 4000-character limit enforcement.
 *
 * @see https://playwright.dev/docs/test-examples
 */

import { test, expect } from '@playwright/test';

test.describe('Lead Form', () => {
  test('lead form submits successfully', async ({ page }) => {
    await page.goto('/de/contact');
    await page.waitForLoadState('networkidle');
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');
    await page.fill('input[name="company"]', 'Test Company');
    await page.selectOption('select[name="subject"]', 'Allgemeine Anfrage');
    await page.fill('textarea[name="message"]', 'Diese Nachricht dient als Test.');
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    const successText = page.locator('text=Erfolgreich, text=Danke, text=Gesendet');
    await expect(successText).toBeVisible({ timeout: 5000 });
  });

  test('lead form enforces 4000-character limit', async ({ page }) => {
    await page.goto('/de/contact');
    await page.waitForLoadState('networkidle');
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');
    const longMessage = 'A'.repeat(4001);
    await page.fill('textarea[name="message"]', longMessage);
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    const errorText = page.locator('text=Länge, text=zu lang, text=4000');
    await expect(errorText).toBeVisible({ timeout: 5000 });
    const successText = page.locator('text=Erfolgreich, text=Danke');
    const isVisible = await successText.isVisible();
    expect(isVisible).toBe(false);
  });

  test('lead form with valid-length message submits', async ({ page }) => {
    await page.goto('/de/contact');
    await page.waitForLoadState('networkidle');
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');
    await page.fill('textarea[name="message"]', 'Diese Nachricht ist gültig und unter 4000 Zeichen lang.');
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    const successText = page.locator('text=Erfolgreich, text=Danke');
    await expect(successText).toBeVisible({ timeout: 5000 });
  });
});