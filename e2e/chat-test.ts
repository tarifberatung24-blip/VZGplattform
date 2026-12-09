/**
 * E2E Tests for VZGplattform - Chat Flow
 *
 * Tests sending a chat message and seeing it appear.
 *
 * @see https://playwright.dev/docs/test-examples
 */

import { test, expect } from '@playwright/test';

test.describe('Chat Flow', () => {
  test('send and receive chat message', async ({ page }) => {
    await page.goto('/de/auth/login');
    await page.fill('input[name="email"]', 'e2e-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');

    await page.goto('/de/assistant');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('[role="chat"], .chat-container, .message-list')).toBeVisible();

    const messageInput = page.locator('textarea, input[type="text"]').first();
    const testMessage = 'Hallo, dies ist ein Test';
    await messageInput.fill(testMessage);
    await messageInput.press('Enter');

    await page.waitForSelector(`text=${testMessage}`, { timeout: 5000 });

    const sentMessages = page.locator(`text=${testMessage}`);
    await expect(sentMessages).toBeVisible();
  });

  test('chat requires authentication', async ({ page }) => {
    await page.goto('/de/assistant');
    const url = page.url();
    expect(url).toContain('/auth/login') || expect(page).toHaveTitle(/login/);
  });
});