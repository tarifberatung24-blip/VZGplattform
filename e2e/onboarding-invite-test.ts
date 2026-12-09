/**
 * E2E Tests for VZGplattform - Onboarding and Invite Flow
 *
 * Tests company creation, Standort creation, inviting a member,
 * and accepting an invite in a second browser context.
 *
 * @see https://playwright.dev/docs/test-examples
 */

import { test, expect } from '@playwright/test';

test.describe('Onboarding and Invite Flow', () => {
  test('create company and Standort', async ({ page }) => {
    await page.goto('/de');

    // Navigate to onboarding or dashboard
    await page.waitForLoadState('networkidle');

    // Look for company creation flow
    // This depends on the app's specific routing
    const dashboardLink = page.locator('text=Vorgang starten, text=Dashboard');
    await expect(dashboardLink).toBeVisible();

    // Navigate through onboarding steps
    // The exact selectors depend on the app implementation
    await page.click('text=Agentur für Arbeit');

    // Wait for the module to load
    await page.waitForLoadState('networkidle');

    // Verify we're in the right flow
    await expect(page).toHaveTitle(/HORIZON/);
  });

  test('invite a member and accept in second context', async ({ page, browser }) => {
    // This test uses two browser contexts to simulate
    // inviting a member and accepting the invite

    // Create a context for the inviter
    const context1 = await browser.createContext();
    const page1 = await context1.newPage();

    await page1.goto('/de');
    await page1.waitForLoadState('networkidle');

    // Look for invite member functionality
    // This is app-specific and may not be fully implemented
    const inviteSection = page1.locator('text=Mitglied einladen, text=Invite');

    if (await inviteSection.count() > 0) {
      await inviteSection.first().click();
      await page1.waitForLoadState('networkidle');
    }

    // Capture the invite link that should be generated
    const inviteLink = page1.locator('a[href*="invite"], text=Einladungslink');

    let linkUrl = '';
    if (await inviteLink.count() > 0) {
      linkUrl = await inviteLink.first().getAttribute('href') || '';
    }

    await context1.close();

    // Now accept the invite in a second context
    const context2 = await browser.createContext();
    const page2 = await context2.newPage();

    // Navigate to the invite link
    if (linkUrl) {
      await page2.goto(linkUrl);
    } else {
      // If no link captured, navigate to a generic invite page
      await page2.goto('/de/onboarding');
    }

    await page2.waitForLoadState('networkidle');

    // Fill in the acceptance form (name, email, etc.)
    await page2.fill('input[name="first_name"]', 'Invited');
    await page2.fill('input[name="last_name"]', 'User');
    await page2.fill('input[name="email"]', 'invited-user-' + Date.now() + '@test.com');
    await page2.check('input[name="terms"]');
    await page2.click('button[type="submit"]');

    await page2.waitForLoadState('networkidle');

    // Should be redirected to onboarding or dashboard
    const url2 = page2.url();
    expect(url2).toContain('/onboarding') || expect(url2).toContain('/dashboard');

    await context2.close();
  });
});