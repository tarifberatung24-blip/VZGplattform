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

    // Fill in the lead form
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');
    await page.fill('input[name="company"]', 'Test Company');
    await page.selectOption('select[name="subject"]', 'Allgemeine Anfrage');

    // Fill in the message with some content
    const testMessage = 'Diese Nachricht dient als Test für das Lead-Formular.';
    await page.fill('textarea[name="message"]', testMessage);

    // Submit the form
    await page.click('button[type="submit"]');

    await page.waitForLoadState('networkidle');

    // Should show success message or redirect
    const successText = page.locator('text=Erfolgreich, text=Danke, text=Gesendet');
    await expect(successText).toBeVisible({ timeout: 5000 });
  });

  test('lead form enforces 4000-character limit', async ({ page }) => {
    await page.goto('/de/contact');

    await page.waitForLoadState('networkidle');

    // Fill in basic form fields
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');

    // Create a message that exceeds 4000 characters
    const longMessage = 'A'.repeat(4001);
    await page.fill('textarea[name="message"]', longMessage);

    // Attempt to submit
    await page.click('button[type="submit"]');

    await page.waitForLoadState('networkidle');

    // Should show validation error about length
    const errorText = page.locator('text=Länge, text=zu lang, text=4000');
    await expect(errorText).toBeVisible({ timeout: 5000 });

    // The form should not submit successfully
    const successText = page.locator('text=Erfolgreich, text=Danke');
    // Expect no success message (or it should be hidden)
    const isVisible = await successText.isVisible();
    expect(isVisible).toBe(false);
  });

  test('lead form with valid-length message submits', async ({ page }) => {
    await page.goto('/de/contact');

    await page.waitForLoadState('networkidle');

    // Fill in basic form fields
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test-user@vzg-test.com');

    // Create a message under 4000 characters
    const validMessage = 'Diese Nachricht ist gültig und unter 4000 Zeichen lang.';
    await page.fill('textarea[name="message"]', validMessage);

    // Submit the form
    await page.click('button[type="submit"]');

    await page.waitForLoadState('networkidle');

    // Should show success message
    const successText = page.locator('text=Erfolgreich, text=Danke');
    await expect(successText).toBeVisible({ timeout: 5000 });
  });
});