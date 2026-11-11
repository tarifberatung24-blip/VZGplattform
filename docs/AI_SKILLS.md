# HORIZON AI skills

Project-local reusable skills live under `.openhands/skills/`. There are 36 skills. They are intentionally narrow: each skill routes an agent to the relevant repository rules and verification criteria; they do not authorize deployment, merge, schema changes, or access to customer data.

| Skill | Use for |
|---|---|
| `horizon-phase-context` | phase-scoped context and governance |
| `horizon-upload-guard` | upload validation and project identity |
| `horizon-document-intake` | document intake, preview, OCR proposals |
| `horizon-case-workflow` | owner-scoped cases and state transitions |
| `horizon-contract-workflow` | contracts, renewals, deadlines, recurring costs |
| `horizon-provenance` | evidence, sources, calculations, confidence |
| `horizon-i18n-quality` | German/Bulgarian/English localization |
| `horizon-security-review` | auth, RLS assumptions, secrets, approvals |
| `horizon-ui-qa` | browser, responsive, accessibility, visual smoke tests |
| `horizon-release-gate` | quality gate and handoff report |
| `horizon-render-ops` | Render deployment operations and infrastructure governance |
| `horizon-retry-resilience` | retry behavior, resilience, and failure recovery |

These skills accelerate implementation and review. They do not make an unverified product phase DONE.

Two of the 36 are vendored from [supabase/agent-skills](https://github.com/supabase/agent-skills)
(MIT): `supabase` and `supabase-postgres-best-practices`. They carry the generic Supabase/Postgres
guidance the `horizon-*` skills build on, and each names in its own `## When not to use` section the
HORIZON-specific rules that take precedence over it.

They follow the open Agent Skills format and are validated by `pnpm skills:check` in CI; see
[AGENT_SKILLS.md](AGENT_SKILLS.md) for the format and how to add one.

See [AI_ORCHESTRATION.md](AI_ORCHESTRATION.md) for the multi-model, connector, plugin, permission, and parallel-work contract.
