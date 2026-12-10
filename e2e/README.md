# End-to-end tests (Playwright)

Read-only by default. Files are named `*.e2e.ts` so vitest never collects them.

```bash
npm run build && npm run start      # or: npm run dev
E2E_BASE_URL=http://localhost:3000 npm run e2e
npx playwright install chromium     # once
```

| Variable | Purpose |
|---|---|
| `E2E_BASE_URL` | Site under test. Default `http://localhost:3000`. |
| `E2E_USER_EMAIL`, `E2E_USER_PASSWORD` | Optional **non-admin** test account. Without them the sign-in checks skip. |
| `E2E_ALLOW_WRITES=1` | Also run tests that store data (a row in `leads`). Off by default. |

Never put credentials in the repo. The manual GitHub workflow `E2E (manual)` reads them from repository secrets if present.
