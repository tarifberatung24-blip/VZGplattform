---
name: horizon-data-redaction
description: Remove secrets and sensitive customer data from prompts, logs, traces, screenshots, and model handoffs. Use before sending data to a model, connector, plugin, browser, or observability system.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use before sending data to a model, connector, plugin, browser, or observability system.

## When not to use

- General logging or telemetry design (use `horizon-observability`).

Classify data, minimize fields, redact tokens and identifiers, and use synthetic examples for tests. Do not paste `.env`, service-role keys, private URLs, customer documents, or full database rows into an agent context. Verify redaction before transmission and report what was intentionally omitted.

## Gotchas

- **Never read or print `.env*`, tokens, keys, or customer data** (AGENTS.md hard stop). `GET` on
  Render's `/v1/services/{id}/env-vars` returns values — never paste the output into a prompt or a commit.
- The AI router journal (`.openhands/runtime/ai-runs/`) and `steward-reports/` are the safe observability
  surfaces: they carry IDs and status, never prompts, documents, images, or tokens.
- Service-role keys (`SUPABASE_SECRET_KEY`) and the connector vault keyring
  (`HORIZON_CONNECTOR_KEYRING` → `HORIZON_AI_CREDENTIAL_KEYRING` → HKDF from `SUPABASE_SECRET_KEY`) must
  never leave the server. `envelope.ts` and `connectors/store.ts` are `server-only` for this reason.
