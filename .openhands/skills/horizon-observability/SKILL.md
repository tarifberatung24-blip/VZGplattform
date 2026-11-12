---
name: horizon-observability
description: Add safe, useful telemetry for agent runs, tools, latency, errors, and user-approved actions. Use for debugging orchestration, connectors, workflows, or production-like smoke tests.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for debugging orchestration, connectors, workflows, or production-like smoke tests.

## When not to use

- Storing customer data, raw prompts, or documents in a second data store.

Record correlation ID, operation, duration, outcome category, retry count, and tool/model identifiers. Never log secrets, raw prompts with customer data, full documents, or authentication headers. Make traces useful without making them a second customer-data store.

## Gotchas

- **`/api/health` is the one honest readiness surface** and reads real configuration. A count that fails
  reads as `null`, **never `0`** — never emit an invented number to look complete.
- The AI router writes a redacted journal under `.openhands/runtime/ai-runs/`: task ID, workspace, branch,
  pipeline, step, retry count, timestamps, and controlled error status only. Prompts, document contents,
  images, tokens, and provider responses are **never** persisted there.
- `lib/horizon/platform/status.ts` `readPlatformStatus` is the single source of platform readiness, shared
  by the admin console and `/api/health`. Type its env param as `Record<string, string | undefined>`, not
  `NodeJS.ProcessEnv` (the build's tsc requires `NODE_ENV`).
- Service-role reads leave an `admin.view_*` audit row — never render `loadOverview` against production just
  to look at the shell.
