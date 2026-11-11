---
name: horizon-connector-registry
description: Register and audit external connectors with explicit capabilities, scopes, owners, and failure modes. Use when adding GitHub, Supabase, Render, browser, email, calendar, storage, payment, or research connectors.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use when adding GitHub, Supabase, Render, browser, email, calendar, storage, payment, or research connectors.

## When not to use

- Using an existing connector rather than adding one.
- Storing credentials in the repository, a skill, or a log.

Document provider, read/write capabilities, required scopes, data classes, authentication mechanism, timeout, retry policy, and human approval boundary. Default new connectors to read-only and least privilege. Never place credentials in skills, logs, prompts, or repository files.
