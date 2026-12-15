# HORIZON AI skills

Project-local reusable skills live under `.agents/skills/` (canonical; `pnpm agents:sync` mirrors them to `.claude/skills/` and `.clinerules/skills/`). There are 39 skills: 37 `horizon-*` plus two vendored Supabase skills. They are intentionally narrow: each skill routes an agent to the relevant repository rules and verification criteria; they do not authorize deployment, merge, schema changes, or access to customer data.

| Skill | Use for |
|---|---|
| `horizon-accessibility` | keyboard, focus, contrast, motion, and assistive-technology support |
| `horizon-api-contracts` | request/response/error/auth/version contracts, regression-tested |
| `horizon-browser-agent` | bounded browser automation for real route verification |
| `horizon-case-workflow` | owner-scoped cases and state transitions |
| `horizon-connector-registry` | registering and auditing external connectors |
| `horizon-consensus-review` | reconciling independent model outputs with evidence |
| `horizon-contract-workflow` | contracts, renewals, deadlines, recurring costs |
| `horizon-data-subject-rights` | DSGVO access, export, erasure, consent withdrawal and retention |
| `horizon-cost-latency` | token/time/model/connector budgets and graceful degradation |
| `horizon-data-redaction` | removing secrets and customer data from prompts, logs, handoffs |
| `horizon-document-intake` | document intake, preview, OCR proposals, confirmation |
| `horizon-i18n-quality` | German/Bulgarian/English localization |
| `horizon-incident-response` | triage, containment, and evidence for failures |
| `horizon-llm-output-guard` | deterministic checks on model output before it is shown or stored |
| `horizon-knowledge-retrieval` | current external knowledge with source ranking and citations |
| `horizon-mcp-operations` | MCP servers, transports, sessions, tool registration |
| `horizon-model-routing` | selecting models by task, risk, latency, and tools |
| `horizon-multi-model-orchestrator` | coordinating independent analyses into one decision |
| `horizon-observability` | safe telemetry for runs, tools, latency, errors |
| `horizon-parallel-work` | splitting independent work without file/branch conflicts |
| `horizon-pdf-operations` | local PDF inspection, page extraction, split, merge, OCR prep |
| `horizon-performance` | route/browser/model/data performance with measurable budgets |
| `horizon-permission-boundary` | approval gates before write-capable or autonomous actions |
| `horizon-phase-context` | phase-scoped context and governance |
| `horizon-pilot-activation` | Welcome Desk pilot onboarding, activation and conversion |
| `horizon-plugin-lifecycle` | evaluate, version, sandbox, and remove agent plugins |
| `horizon-provenance` | evidence, sources, calculations, confidence |
| `horizon-release-gate` | quality gate and handoff report |
| `horizon-fly-ops` | Fly.io deployment, machine, release and runtime diagnostics |
| `horizon-retry-resilience` | retry behavior, resilience, and failure recovery |
| `horizon-security-review` | auth, RLS assumptions, secrets, approvals |
| `horizon-supabase-audit` | read-only Supabase project, migration, RLS, and auth audit |
| `horizon-superpowers-workflow` | disciplined specify/implement/test/review/verify loop |
| `horizon-task-decomposition` | turning broad requests into approved, verifiable deliverables |
| `horizon-test-generation` | focused regression tests from invariants and defects |
| `horizon-ui-qa` | browser, responsive, accessibility, visual smoke tests |
| `horizon-upload-guard` | upload validation and project identity |
| `supabase` | any task involving Supabase products, SSR clients, auth, or CLI |
| `supabase-postgres-best-practices` | Postgres best practices for a Postgres database |

These skills accelerate implementation and review. They do not make an unverified product phase DONE.

Two of the 39 are vendored from [supabase/agent-skills](https://github.com/supabase/agent-skills)
(MIT): `supabase` and `supabase-postgres-best-practices`. They carry the generic Supabase/Postgres
guidance the `horizon-*` skills build on, and each names in its own `## When not to use` section the
HORIZON-specific rules that take precedence over it.

They follow the open Agent Skills format and are validated by `pnpm skills:check` in CI; see
[SKILLS-ARCHITECTURE.md](agents/SKILLS-ARCHITECTURE.md) for source paths and mirror maintenance.

## Format and authoring rules

Each skill is a directory containing a `SKILL.md` file with YAML frontmatter followed by
Markdown instructions. The `name` must be lowercase kebab-case and exactly match the
directory name; `description` must state both the capability and when the skill should be
used. Optional frontmatter fields include `license`, `compatibility`, `metadata`, and
`allowed-tools`. HORIZON skills use a clear trigger line and a `## When not to use`
boundary so near-miss tasks do not load unrelated rules.

Edit only `.agents/skills/`, then run `pnpm agents:sync`, `pnpm skills:check`, and
`pnpm agents:check`. Commit the canonical skill and its `.claude/skills/` and
`.clinerules/skills/` mirrors together. The mirrors must be byte-identical; they are
generated compatibility copies, not independent sources.

See [SKILLS-ARCHITECTURE.md](agents/SKILLS-ARCHITECTURE.md) for the mirror contract and
[AI_ORCHESTRATION.md](AI_ORCHESTRATION.md) for multi-model, connector, plugin, permission,
and parallel-work behavior.
