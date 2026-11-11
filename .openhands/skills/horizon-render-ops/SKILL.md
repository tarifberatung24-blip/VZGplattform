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
