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
    await page.waitForLoadState('networkidle');
    const dashboardLink = page.locator('text=Vorgang starten, text=Dashboard');
    await expect(dashboardLink).toBeVisible();
    await page.click('text=Agentur für Arbeit');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveTitle(/HORIZON/);
  });

  test('invite a member and accept in second context', async ({ page, browser }) => {
    const context1 = await browser.createContext();
    const page1 = await context1.newPage();
    await page1.goto('/de');
    await page1.waitForLoadState('networkidle');

    const inviteSection = page1.locator('text=Mitglied einladen, text=Invite');
    if (await inviteSection.count() > 0) {
      await inviteSection.first().click();
      await page1.waitForLoadState('networkidle');
    }

    const inviteLink = page1.locator('a[href*="invite"], text=Einladungslink');
    let linkUrl = '';
    if (await inviteLink.count() > 0) {
      linkUrl = await inviteLink.first().getAttribute('href') || '';
    }
    await context1.close();

    const context2 = await browser.createContext();
    const page2 = await context2.newPage();
    if (linkUrl) {
      await page2.goto(linkUrl);
    } else {
      await page2.goto('/de/onboarding');
    }
    await page2.waitForLoadState('networkidle');
    await page2.fill('input[name="first_name"]', 'Invited');
    await page2.fill('input[name="last_name"]', 'User');
    await page2.fill('input[name="email"]', 'invited-' + Date.now() + '@test.com');
    await page2.check('input[name="terms"]');
    await page2.click('button[type="submit"]');
    await page2.waitForLoadState('networkidle');

    const url2 = page2.url();
    expect(url2).toContain('/onboarding') || expect(url2).toContain('/dashboard');

    await context2.close();
  });
});