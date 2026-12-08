# VZGplattform — HORIZON by VZG

**Canonical identity — these names are distinct:**

- **Legal entity:** Tarifberater24
- **Expert brand:** VZG CONSULT
- **Product:** HORIZON by VZG
- **Codebase:** VZGplattform

The [Product Constitution](docs/HORIZON_CONSTITUTION.md) is the authoritative source for HORIZON's product identity and architecture invariants. [`AGENTS.md`](AGENTS.md) is the mandatory AI-agent entry point for repository workflow and engineering safety rules.

HORIZON is a Bulgarian/German digital control center for people living in Germany. It brings together contract visibility, document understanding, administrative service requests, case management, deadlines, and user-controlled next steps to help customers **understand, control, and optimize recurring obligations and costs**.

Implementation maturity varies by module. The [Build Ledger](docs/HORIZON_BUILD_LEDGER.md) records module status and verification; the [Master Map](docs/HORIZON_MASTER_MAP.md) describes the target architecture and is not proof that every planned feature is shipped.

HORIZON provides information, analysis support, and document preparation. It is not a tax adviser, lawyer, insurer, insurance broker, credit decision-maker, or government authority.

## Start Here — Project Control Center

Before changing infrastructure, integrations, dashboard routes or production workflows, use the fast agent index:

- **[00 — PROJECT CONTROL CENTER](00_PROJECT_CONTROL_CENTER.md)** — infrastructure, secrets index, repository paths and agent entry point.
- **[GrokBot Dashboard Roadmap](docs/GROKBOT_DASHBOARD_ROADMAP_BG.md)** — exact build scope for the platform Admin Dashboard.
- **[GrokBot First Fix Paths](docs/GROKBOT_FIRST_FIX_PATHS_BG.md)** — prioritized defects, exact source paths and current status.

The platform Admin Dashboard (`/{locale}/admin`) is separate from the employer Welcome Desk dashboard (`/{locale}/welcome-desk/standort`) and the customer dashboard (`/{locale}/dashboard`). Do not create a duplicate surface.

## Current capabilities

- **Bulgarian and German interface** with locale-aware routes (`/bg/...` and `/de/...`); Bulgarian is the default locale.
- **Authentication and onboarding** backed by Supabase Auth, including Google OAuth, phone/SMS sign-in, and MFA surfaces.
- **HORIZON case workspace** at `/{locale}/guide/[caseId]`, using the canonical owner-scoped case model.
- **Document intake and understanding** for supported files, screenshots/photos, pasted text, and email content; OCR, extraction, review, and evidence-aware case context are implemented across the relevant workflows.
- **Case Assistant** for case-scoped explanation and preparation, subject to authentication, ownership checks, provider configuration, and existing safety controls.
- **HORIZON Alpha Team**: a Conductor/control plane with seven registered specialist roles and versioned SOP/skill contracts. It validates context, routes work, and prepares plans/handoffs to the existing Case Assistant; it is not a second AI pipeline or a durable background-run engine.
- **Service Center** with eight free Tarifberater24 service request categories: Wohnsitzanmeldung, Abmeldung/Ummeldung, Steuererklärung, Krankenkassenwechsel, Gewerbeanmeldung, Führerschein-Umschreibung, Aufenthaltstitel, and Beglaubigungen/Übersetzungen.
- **Service request → case provisioning**: authenticated requests are linked to owner-scoped HORIZON cases, with request-scoped idempotency and retry-repair logic. Database migration rollout remains governed separately; code compatibility paths are retained.
- **Administrative and benefits workflows** including Kindergeld, Finanzamt requests, Agentur für Arbeit, Jobcenter, tax questionnaire/PDF preparation, and case correspondence. Individual flows have different completion and verification states.
- **Contract management and HORIZON Radar** for contract records, signals, deadlines, history, and user-approved next steps.
- **Affiliate and partner surfaces** (`/{locale}/versicherungen`, `/{locale}/angebote/*`, `/go/[offer]`) with marked links and Awin reconciliation.
- **Financial education and deterministic opportunity calculations.**
- **HORIZON System Steward V1**: a manually triggered, read-only GitHub Actions monitor that produces Markdown/JSON reports. It does not access customer cases, write to production, publish content, or run on an automatic schedule.
- **PWA support** with install metadata and a service worker.
- **Production health endpoint:** [`/api/health`](https://vzgplattform.onrender.com/api/health).

## Commercial status

The code defines HORIZON ONE, HORIZON BUSINESS, and HORIZON ENTERPRISE tiers with typed feature and usage limits. The public pricing page shows plan information but no prices. This is commercial groundwork, not a live billing system: no payment provider, persisted subscriptions, or paid subscriptions are integrated. Treat prices and rollout as owner decisions. The long-term revenue hypothesis is documented in the [Business Layer and Monetization Brainstorm](docs/HORIZON_BUSINESS_LAYER_BRAINSTORM.md).

## AI and automation boundaries

The Alpha Team provides **specialist registration, routing, case-aware validation, skill contracts, and handoff metadata**. Its current flow hands work to the existing Case Assistant:

```text
User request
  → Alpha Team routing and case/document validation
  → existing Case Assistant
  → evidence / provenance and quality checks
  → user review and approval
  → existing approved action workflow
```

Specialists may analyze, explain, and prepare drafts. Missing evidence or unconfirmed critical facts can block progress. External actions—including sending documents, signing, submitting applications, accepting contracts, making payments, or placing partner orders—remain behind explicit user approval and existing action controls.

Persistent Agent Runs and background orchestration are not documented as shipped production capabilities. The [Alpha Team blueprint](docs/HORIZON_ALPHA_TEAM_BLUEPRINT_BG.md) describes future increments, not an installed workflow engine or autonomous agent loop. The separate [System Steward](docs/HORIZON_SYSTEM_STEWARD.md) is a manually triggered, read-only engineering monitor; it is not customer-facing and does not execute recommendations.

## Technology

| Area | Technology |
| --- | --- |
| Application | Next.js 16 (App Router), React 19, TypeScript |
| Styling and UI | Tailwind CSS 4, shadcn/ui and Base UI primitives, Lucide |
| Internationalization | `next-intl`, Bulgarian (`bg`, default) and German (`de`) |
| Authentication and data | Supabase Auth, PostgreSQL, Storage, RLS |
| AI | Groq via the Vercel AI SDK; optional OpenRouter, Cerebras, local Ollama, Gemini vision where configured |
| Document processing | OCR, `pdfjs-dist`, `tesseract.js`, `pdf-lib` |
| Email and content | `nodemailer` (SMTP), optional per-user Gmail; Puck visual editor (admin) |
| Validation and tests | ESLint, TypeScript, Vitest, `node --test`, repository i18n checks |
| Package manager | pnpm (CI pins 10) |
| Deployment | Render, from GitHub `main` |

## Quick start

### Requirements

- Node.js 22.13 or later (the floor is required by `pdfjs-dist`; CI runs Node 22)
- pnpm 10 (CI pins pnpm 10; the lockfile is `lockfileVersion: 9`)
- A Supabase project for authentication and protected features

### Install and run

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Bulgarian and German routes are available under `/bg` and `/de`.

### Production build locally

```bash
pnpm build
pnpm start
```

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`, service-role credentials, OAuth secrets, or webhook secrets.

| Variable | Required for | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Auth and data | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Auth and data | Public Supabase anon key |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Alternative | Public publishable key, where used by the project |
| `SUPABASE_SECRET_KEY` | Server-side operations | Server-only Supabase secret key; never expose it to the browser (`SUPABASE_SERVICE_ROLE_KEY` is accepted as a legacy fallback) |
| `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL` | Local OAuth | Local callback URL, normally `http://localhost:3000/auth/callback` |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs | Overrides the default site origin used for SEO metadata |
| `GROQ_API_KEY` | AI features | Server-side AI provider key (primary) |
| `HORIZON_AI_ROUTING_PROVIDER` | Case Assistant | `groq` (default), `hermes`, `ollama`, `openai`, `anthropic`, `openrouter`, `lm-studio`, or `vllm` |
| `HORIZON_HERMES_BASE_URL` / `HORIZON_HERMES_API_KEY` / `HORIZON_HERMES_MODEL` | Hermes | OpenAI-compatible base URL (include `/v1`), bearer key, model (`hermes-4-14b` when unset) |
| `HORIZON_AI_FALLBACK_PROVIDER` | Hermes outage | Used only after HTTP 401 or HTTP 503 `not provisioned`. Not used during GPU warmup |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | Optional AI | Cloud fallback for model routing |
| `CEREBRAS_API_KEY` / `CEREBRAS_MODEL` | Optional AI | Alternative document-analysis backend |
| `AI_ALLOW_CLOUD_FALLBACK` | AI routing | Keep `false` when customer documents must stay local; cloud is used only after a local failure or timeout |
| `AUTOMATION_WEBHOOK_URL` | Offer requests | Signed automation webhook URL; an `http://` value is refused |
| `AUTOMATION_WEBHOOK_SECRET` | Offer requests | Shared secret used to authenticate webhook delivery |
| `HORIZON_SMTP_*` | Outbound e-mail | SMTP host, port, user, password, and from address; all required together |
| `HORIZON_GOOGLE_*` / `HORIZON_EMAIL_TOKEN_ENCRYPTION_KEY` | Per-user Gmail | Connect a user's own Gmail account; keep secrets server-side |
| `AFFILIATE_OPERATOR_SECRET` | Affiliate callbacks | Enables `POST /api/affiliate/callback`; unset leaves it disabled (503) |
| `AWIN_PUBLISHER_ID` / `AWIN_API_TOKEN` | Affiliate reconciliation | Awin Publisher API for the daily reconciliation; unset disables it (503) |
| `NOTIFICATIONS_CRON_SECRET` | Scheduled runs | Authenticates `POST /api/notifications/run`; unset disables it (503) |
| `EDITOR_ADMIN_EMAILS` | Page editor | Comma-separated e-mails allowed to edit pages at `/{locale}/admin/editor` |

Public pages and `/api/health` can run without Supabase configuration. Protected routes and integrations require the relevant variables and return a controlled configuration error when they are unavailable. See [`.env.example`](.env.example) for the complete, commented list.

## Common commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm build` | Create a production build |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Run TypeScript without emitting files |
| `pnpm test` | Run the Vitest suite and the `node --test` scripts |
| `pnpm i18n:verify` | Check translation parity, usage, and hardcoded strings |
| `pnpm skills:check` | Validate project agent skills |
| `pnpm supabase:check` | Validate the configured Supabase project |
| `pnpm ai:route "task"` | Route a task to the appropriate local/cloud model |
| `pnpm security:zap` | Run the ZAP security scan helper |

Optional local checks. Run only what is relevant to the change; implementation does not wait on a full verification sequence. The complete check is available manually from GitHub Actions → Optional CI:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm skills:check
pnpm i18n:verify
pnpm build
```

## Project structure

```text
app/                  Next.js App Router pages and API routes
components/           Shared UI and feature components
config/               Local AI model routing configuration
i18n/                 Locale routing and request configuration
lib/                  Domain logic, Supabase helpers, validation, and services
messages/             Bulgarian and German translation dictionaries
public/               PWA assets, icons, and service worker
scripts/              Local validation, AI tooling, and read-only Steward
skills/               Alpha Team SOP/skill contracts (internal, versioned)
.openhands/skills/    Project Agent Skills (open format; validated by `pnpm skills:check`)
supabase/             Migrations, functions, prepared SQL, and RLS tests
docs/                 Product plans, operating notes, and technical scope
proxy.ts              Locale and request proxy
```

## Database and Supabase

Migrations live in `supabase/migrations`. The canonical project is
`mteguzgbiuexmdcrqajj` (`vzg-plattform-deutschland`, `eu-central-1`), recorded in
[`supabase/project.json`](supabase/project.json). Do not edit production tables manually or disable
Row Level Security as a shortcut.

Schema, RLS, grants, and migrations are versioned in `supabase/migrations`. Routine development
does not require a separate security review, pull request, CI wait, or GitHub Environment approval.
Production migrations are started manually from Actions → HORIZON Apply Migration: select the migration
file and set `apply=true` to apply it after disposable-PostgreSQL validation. The workflow reuses the
existing repository secret `VZG_DB_PASSWORD`; duplicate Environment secrets and backup approval stages
are not required. Keep authentication, tenant isolation, RLS, private storage, and server-side secrets
enabled for real user data. Some recent request-id and artifact-idempotency changes include prepared
migrations and compatibility behavior; a merged code change alone must not be treated as proof that a
production migration has been applied. See
[`docs/SUPABASE_MIGRATION_HISTORY_REPAIR.md`](docs/SUPABASE_MIGRATION_HISTORY_REPAIR.md) and
[`SUPABASE_CONSOLIDATION_PLAN.md`](SUPABASE_CONSOLIDATION_PLAN.md).

The repository also contains prepared SQL and RLS tests under `supabase/prepared` and
`supabase/tests` that are not applied by the normal migration flow.

## Deployment

The production service is deployed automatically from GitHub `main` to Render. The normal fast-shipping
flow is:

1. Commit and push the focused change to `main`.
2. Render builds and deploys automatically.
3. Verify the health endpoint and the relevant localized route.

GitHub CI is optional and can be started manually from Actions → Optional CI. It is not a prerequisite
for implementation or deployment.

Production checks:

```bash
curl -i https://vzgplattform.onrender.com/api/health
curl -I https://vzgplattform.onrender.com/bg/auth/login
curl -I https://vzgplattform.onrender.com/de/auth/login
```

`/api/health` returns JSON with a `status`, the deployed `revision` (from `RENDER_GIT_COMMIT`), and
`integrations` / `capabilities` booleans. It never echoes a host, username, or key.

## Documentation

- [`docs/HORIZON_CONSTITUTION.md`](docs/HORIZON_CONSTITUTION.md) — approved product identity, workspace model, architecture invariants, and AI-agent anti-regression rules
- [`docs/HORIZON_MASTER_MAP.md`](docs/HORIZON_MASTER_MAP.md) — supporting target architecture and route/engine map; not a mandatory phase gate
- [`docs/HORIZON_BUILD_LEDGER.md`](docs/HORIZON_BUILD_LEDGER.md) — evidence-based implementation status per phase
- [`docs/HORIZON_EXECUTION_CHECKLIST.md`](docs/HORIZON_EXECUTION_CHECKLIST.md) — working checklist; it does not override governance
- [`docs/HORIZON_ALPHA_TEAM_BLUEPRINT_BG.md`](docs/HORIZON_ALPHA_TEAM_BLUEPRINT_BG.md) — Alpha Team architecture and future execution increments
- [`docs/HORIZON_SYSTEM_STEWARD.md`](docs/HORIZON_SYSTEM_STEWARD.md) — read-only engineering monitor and report contract
- [`docs/FINAL_SITE_MAP.md`](docs/FINAL_SITE_MAP.md) — reachable routes and access gates
- [`docs/AI_ORCHESTRATION.md`](docs/AI_ORCHESTRATION.md) — multi-model and connector orchestration
- [`docs/HORIZON_AI_CONNECT.md`](docs/HORIZON_AI_CONNECT.md) — AI provider registry and connection API
- [`docs/HORIZON_BUSINESS_LAYER_BRAINSTORM.md`](docs/HORIZON_BUSINESS_LAYER_BRAINSTORM.md) — product separation and a staged, evidence-led monetization hypothesis
- [`docs/AUTOMATION_OFFER_REQUEST_PLAN.md`](docs/AUTOMATION_OFFER_REQUEST_PLAN.md) — offer-request webhook contract and operating plan
- [`docs/AFFILIATE_LAUNCH_PLAN.md`](docs/AFFILIATE_LAUNCH_PLAN.md) — affiliate launch scope
- [`docs/PDF_EXPORT_SCOPE.md`](docs/PDF_EXPORT_SCOPE.md) — PDF export scope
- [`AGENTS.md`](AGENTS.md) — agent entry point and shipping rules

## Security and data handling

Treat uploaded documents, financial profiles, authentication data, and extracted facts as sensitive.
Keep secrets server-side, use least-privilege Supabase access, preserve RLS policies, validate webhook
signatures, and avoid logging customer content or credentials. Changes affecting authentication,
database schema, access policies, payments, or production data require explicit review.

## License

This repository is proprietary and **all rights are reserved**. No permission is granted to use, copy,
modify, publish, distribute, sublicense, or sell any portion of the software without prior written
permission from the copyright holder. See [`LICENSE`](LICENSE) for the full terms.

## Disclaimer

HORIZON by VZG (a product of Tarifberater24, expert brand VZG CONSULT) provides informational
support, analysis assistance, and document preparation. It does not replace professional tax, legal,
insurance, or government advice. HORIZON is not the insurer, no premium or approval is guaranteed,
no decision is automated, affiliate links are marked, and official decisions remain with the
competent authorities.
