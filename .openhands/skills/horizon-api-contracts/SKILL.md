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
