---
name: horizon-test-generation
description: Generate focused regression tests from invariants, boundaries, and observed defects. Use when changing logic, routes, validation, auth, storage, or user workflows.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use when changing logic, routes, validation, auth, storage, or user workflows.

## When not to use

- Documentation, README, or configuration changes with no behaviour to test.

Start with the invariant and a failing test when practical. Cover happy path, missing input, malformed input, unauthorized user, other owner, retry, and persistence failure. Prefer deterministic synthetic fixtures. Test behavior and security boundaries, not implementation wording or snapshots alone.

## Gotchas

- **Only `vitest` is installed — no jsdom/happy-dom.** Do not add a render-test stack. Component tests are
  **source-text assertions** (`readFileSync` + `toContain`).
- `ops-console/test/*.test.mjs` and `scripts/**/*.test.mjs` run under `node --test`, not `vitest`; the
  project's `test` script chains both.
- The sandbox injects `NEXT_PUBLIC_SUPABASE_URL`, which makes `lib/documents/validation.test.ts` fail for
  an unrelated reason — run `env -u NEXT_PUBLIC_SUPABASE_URL` for a truthful result.
- Test doubles exist: `lib/horizon/business-consultant/testing/fake-supabase.ts` (ignores `.select()`
  projections). `envelope.ts`/`connectors/store.ts` are `server-only`, so a route test must `vi.mock` the
  store.
- After any manual JSX edit, run `tsc --noEmit`: a mis-nested tag is a parse error, not a warning (there is
  no `.prettierrc`; eslint only).
