---
name: horizon-connector-registry
description: Register and audit external connectors with explicit capabilities, scopes, owners, and failure modes. Use when adding GitHub, Supabase, Fly.io, optional legacy Render monitoring, browser, email, calendar, storage, payment, or research connectors.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use when adding GitHub, Supabase, Fly.io, optional legacy Render monitoring, browser, email, calendar, storage, payment, or research connectors.

## When not to use

- Using an existing connector rather than adding one.
- Storing credentials in the repository, a skill, or a log.

Document provider, read/write capabilities, required scopes, data classes, authentication mechanism, timeout, retry policy, and human approval boundary. Default new connectors to read-only and least privilege. Never place credentials in skills, logs, prompts, or repository files.

## Gotchas

- **Secrets go through one envelope, never a new key.** `lib/horizon/crypto/envelope.ts` is the single
  AES-256-GCM implementation. The keyring resolves without a new variable:
  `HORIZON_CONNECTOR_KEYRING` → `HORIZON_AI_CREDENTIAL_KEYRING` → HKDF-SHA256 from `SUPABASE_SECRET_KEY`.
  `envelope.ts` and `lib/horizon/connectors/store.ts` are `server-only`, so a test that imports a route or
  registry using them must `vi.mock` the store.
- **SMTP is DB-first, env is the fallback.** A row in `public.horizon_connector_credentials`
  (service-role-only, RLS on, no policy) wins over the environment. `resolveSmtpConfig()` in
  `lib/horizon/connectors/store.ts` is the single precedence point and returns `{config, source}`, which
  `/api/health` reports as `sendSource` (`database` | `environment` | `none`).
- **`lib/horizon/send/registry.ts` `smtpConfig()` is async and reads fresh on every send** — no process
  cache, on purpose, so a console save takes effect without a restart.
- **Gmail OAuth** is configured with `HORIZON_GOOGLE_CLIENT_ID` / `_CLIENT_SECRET` / `_REDIRECT_URI` and
  `HORIZON_EMAIL_TOKEN_ENCRYPTION_KEY`. Routes: `/api/integrations/google/connect` and `/callback`; the
  connection is stored owner-scoped in `public.user_email_connections` (RLS). `resolveProvider()` checks
  Gmail before SMTP, so a connected mailbox is used first.
- Adding any `app/api/**` route makes `lib/admin/api-catalog.generated.ts` stale — run
  `node scripts/api-catalog.mjs` or CI fails.
