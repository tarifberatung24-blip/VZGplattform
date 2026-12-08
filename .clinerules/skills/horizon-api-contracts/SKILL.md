---
name: horizon-api-contracts
description: Keep API request, response, error, auth, and version contracts explicit and regression-tested. Use for route handlers, server actions, webhooks, integrations, or client-server mismatches.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for route handlers, server actions, webhooks, integrations, or client-server mismatches.

## When not to use

- Pure UI or visual work.
- Authoring database migrations or RLS policies.

Define schemas at the boundary, reject unknown or invalid data where appropriate, and return stable error categories without leaking internals. Test authentication, authorization, idempotency, retries, and backward compatibility. Never use a client-provided owner ID as authorization.

## Gotchas

- **Adding any `app/api/**` route makes `lib/admin/api-catalog.generated.ts` stale.** Run
  `node scripts/api-catalog.mjs` and keep `node --test scripts/api-catalog.test.mjs` green, or CI fails on
  "committed API catalog matches the app/api tree". The generator reads both direct `export function GET`
  and `export { GET, PUT }` re-exports.
- `mkdir -p` the directory before creating a route file: the editor cannot create a file in a missing dir.
- `/api/health` is the public readiness contract; keep it honest (a failed count reads as `null`, never `0`).
- A 307 → `/{locale}/auth/login` is the production "configured + anonymous" response; a 404 usually means
  the bare path is missing from `proxy.ts` `localizedStaticPaths`, not that the route is absent.
