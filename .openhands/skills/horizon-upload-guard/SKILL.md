---
name: horizon-upload-guard
description: Diagnose and harden document upload validation without weakening project or tenant boundaries. Use for upload, storage, project-identity, file-type, size, or document-ingestion changes.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for upload, storage, project-identity, file-type, size, or document-ingestion changes.

## When not to use

- General storage features with no upload or project-identity concern.

- Read `PROJECT_RULES.md`, `supabase/project.json`, `lib/documents/validation.ts`, the upload route, and related tests.
- Treat the canonical Supabase project as configuration, not as a value to infer from environment or legacy references.
- Validate project identity, authentication, file size/type, and ownership before storage writes.
- Use synthetic fixtures only. Never print customer files, tokens, or authenticated URLs.
- Add regression tests for canonical URL, trailing slash, wrong project, missing project, unauthenticated user, and invalid file.
- Keep remote upload smoke tests separate from local unit tests and label missing cloud access as BLOCKED.

## Gotchas

- **The canonical project is `mteguzgbiuexmdcrqajj`** (`supabase/project.json` →
  `projectRef`, name `vzg-plattform-deutschland`, region `eu-central-1`). It is configuration, not
  something to infer from the environment or a legacy reference.
- `isCanonicalSupabase(url = process.env.NEXT_PUBLIC_SUPABASE_URL)` (`lib/documents/validation.ts`) reads
  the env var by default, so a test that means to exercise the *missing* URL case must pass `undefined`
  explicitly — the sandbox's injected `NEXT_PUBLIC_SUPABASE_URL` otherwise makes it pass the check.
- Validate project identity, auth, size/type, and ownership **before** any storage write; the upload path
  must never trust a client-supplied project or owner.
