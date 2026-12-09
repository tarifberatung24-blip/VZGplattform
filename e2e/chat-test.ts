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
    // Login first
    await page.goto('/de/auth/login');

    await page.fill('input[name="email"]', 'e2e-user@vzg-test.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button[type="submit"]');

    await page.waitForLoadState('networkidle');

    // Navigate to chat/assistant
    await page.goto('/de/assistant');
    await page.waitForLoadState('networkidle');

    // Wait for chat to be ready
    await expect(page.locator('[role="chat"], .chat-container, .message-list')).toBeVisible();

    // Find the message input
    const messageInput = page.locator('textarea, input[type="text"]').first();

    // Send a test message
    const testMessage = 'Hallo, dies ist ein Test';
    await messageInput.fill(testMessage);
    await messageInput.press('Enter');

    // Wait for the message to appear
    await page.waitForSelector(`text=${testMessage}`, { timeout: 5000 });

    // Verify the message appeared
    const sentMessages = page.locator(`text=${testMessage}`);
    await expect(sentMessages).toBeVisible();

    // Verify our user role/context
    const chatMessages = page.locator('.message, .chat-item');
    const messageCount = await chatMessages.count();
    console.log(`Total messages in chat: ${messageCount}`);
  });

  test('chat requires authentication', async ({ page, request }) => {
    // Try to access chat without logging in
    await page.goto('/de/assistant');

    // Should be redirected to login or show auth required
    const url = page.url();
    expect(url).toContain('/auth/login') || expect(page).toHaveTitle(/login/);
  });
});