# E2E Tests - VZGplattform

## Overview

This directory contains end-to-end (E2E) tests for the HORIZON by VZG platform using Playwright.
The tests verify core user flows in the German locale (`/de`).

## Test Coverage

The following user flows are covered:

1. **Public Landing Page** (`public-landing-test.ts`)
   - Home page renders without critical console errors
   - Legal footer links (Impressum, Datenschutz, AGB, Widerruf, Affiliate-Hinweis) are accessible
   - CSP header is present on public pages

2. **Authentication Flow** (`auth-flow-test.ts`)
   - Sign up with valid credentials
   - Login with existing credentials
   - Logout completes successfully

3. **Onboarding and Invite Flow** (`onboarding-invite-test.ts`)
   - Create company and Standort
   - Invite a member and accept invite in a second browser context

4. **Chat Flow** (`chat-test.ts`)
   - Send and receive chat messages
   - Chat requires authentication

5. **Lead Form** (`lead-form-test.ts`)
   - Lead form submits successfully
   - Lead form enforces 4000-character limit
   - Lead form with valid-length message submits

6. **Admin Access Control** (`admin-access-test.ts`)
   - Non-admin user gets 404 on `/de/admin`
   - Anonymous user is redirected to login on `/de/admin`
   - Authenticated non-admin cannot access protected admin routes

## Prerequisites

- Node.js 22 (or as specified in engines)
- pnpm 10 (or as specified in packageManager)
- Playwright browsers installed: `pnpm exec playwright install`

## Running Tests Locally

### 1. Start the development server

```bash
pnpm dev
```

The server will be available at `http://localhost:3000` by default.

### 2. Run the E2E tests

```bash
# Using npm script (if configured) or directly:
pnpm exec playwright test
```

Or run specific test files:
```bash
pnpm exec playwright test e2e/public-landing-test.ts
pnpm exec playwright test e2e/auth-flow-test.ts
# etc.
```

### 3. Run tests against a custom base URL

```bash
E2E_BASE_URL=http://localhost:3000 pnpm exec playwright test
```

### 4. Run tests with custom credentials

```bash
E2E_USER_EMAIL=myuser@example.com \
E2E_USER_PASSWORD=mypassword \
pnpm exec playwright test
```

## Test Configuration

The tests use the following environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `E2E_BASE_URL` | `http://localhost:3000` | Base URL for the application under test |
| `E2E_USER_EMAIL` | `e2e-test@vzg-test.com` | Test user email for authentication |
| `E2E_USER_PASSWORD` | `testpassword123` | Test user password for authentication |
| `NEXT_PUBLIC_LOCALE` | `bg` | Locale for tests (bg or de) |

## GitHub Actions

A manual-only workflow is available at `.github/workflows/e2e.yml`.

To run the workflow manually:

1. Go to the Actions tab in GitHub
2. Click "Run workflow" on the "E2E Tests" workflow
3. Optionally override `E2E_BASE_URL`, `E2E_USER_EMAIL`, `E2E_USER_PASSWORD`
4. Click "Run workflow"

The workflow:
- Checks out the repository
- Sets up Node.js 22
- Installs dependencies with pnpm
- Builds the application
- Runs Playwright tests against the configured base URL
- Uploads the test report as an artifact

## Adding New Tests

1. Create a new test file in `e2e/` following the naming convention `*.test.ts`
2. Import `test` and `expect` from `@playwright/test`
3. Use `test.describe()` and `test()` to organize tests
4. Follow the existing patterns for page interactions
5. Tests should skip cleanly (using `test.skip()` or `test.describe.skip()`) if they require
   data or features that the app cannot create in the test environment
6. Never hardcode secrets or sensitive data in test files

## Test Skipping

Tests that need data the app can't create themselves must skip cleanly with a clear reason,
not fail. Use the pattern:

```typescript
test.skip('description', async ({ page }) => {
  // Test body - will be skipped
}, 'Reason for skipping');
```

Or use `test.describe.skip()` to skip entire test groups.