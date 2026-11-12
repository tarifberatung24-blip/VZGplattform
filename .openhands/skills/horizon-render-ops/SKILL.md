---
name: horizon-render-ops
description: Diagnose Render builds, deploys, logs, and runtime health without changing production configuration implicitly. Use for Render deployment or runtime incidents.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for Render deployment or runtime incidents.

## When not to use

- Application-code changes; this skill only diagnoses deployment and runtime health.

Separate source/build failure, environment failure, runtime failure, and route failure. Read logs with secrets redacted, identify the exact commit and service, and reproduce locally where possible. Do not redeploy, change env vars, domains, scaling, or service settings without owner approval. Verify the actual deployed route after an authorized deploy.

## Gotchas

- **`PUT /v1/services/{id}/env-vars` is a FULL REPLACE, not a merge.** Sending one variable wipes every
  other one. Back up first (`GET .../env-vars`), and restore byte-identically. Prefer the Render dashboard
  for single edits; never probe the write path against production.
- Render log search: `GET api.render.com/v1/logs?ownerId=<owner>&resource=<service>&text=<query>`. The owner
  is `tea-daimb3lg1s2s73ftuq3g`, the service is **"Horizon"** (`$RENDER_SERVICE_ID`), branch `main`,
  autoDeploy on commit. `GET /v1/services/{id}/env-vars` returns keys **and values** — handle with care.
- **A 307 → `/{locale}/auth/login` is the "configured + anonymous" signal in production.** A 404 usually
  means a `proxy.ts` `localizedStaticPaths` miss (the page built fine but the bare path was never
  allowlisted), not a missing page.
- `pkill -f "next start"` misses the local server — the process is named `next-server`.
- `/api/health` is the fastest production probe; it reports `revision`, `send`/`sendSource`, `awin`, etc.
