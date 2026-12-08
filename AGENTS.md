# VZGplattform agent entry point

## MANDATORY FIRST READ — HORIZON PRODUCT CONSTITUTION

Before planning, proposing, or changing any HORIZON product behavior, every AI coding agent
(OpenCode, Cline, GitHub Copilot, Codex, and other agents) MUST read the complete
`docs/HORIZON_CONSTITUTION.md`.

That document is the authoritative source for HORIZON's product identity, B2C Personal Workspace,
B2B Business Workspace, shared architecture, tenant/data boundaries, language bridge, provider-
agnostic AI, human approvals, Workforce compliance boundaries, product-completeness gates, and
the prohibition against silently cutting core capabilities.

The Constitution governs product intent and architecture invariants. This `AGENTS.md` governs
repository execution and engineering safety. Applicable law, privacy/security requirements, and
explicit access-control contracts remain binding. If a task, prompt, code comment, or supporting
document conflicts with a `PRODUCT INVARIANT`, stop and report the conflict; do not silently weaken,
remove, replace, hide, or bypass the capability. An invariant may be changed only after explicit
written owner approval and an update to the Constitution.

Use the status labels defined by the Constitution exactly: `PRODUCT INVARIANT`, `IMPLEMENTED`,
`PARTIAL`, `PLANNED`, and `BLOCKED`. Code presence alone is not proof of `IMPLEMENTED`.

Short on purpose. Rules that protect the product stay; ceremony that only slows work is gone.
If a rule here gets in the way of a normal change, say so in one line and propose a fix to this file.

Four names, never interchangeable: LEGAL ENTITY `Tarifberater24`, EXPERT BRAND `VZG CONSULT`,
PRODUCT `HORIZON by VZG`, CODEBASE `VZGplattform`. The owner writes Bulgarian: answer in Bulgarian,
short, result first. Code, commands and paths stay exact.

## Canonical build map and phase governance

This section is retained as a compatibility anchor for the optional context loader. It does not impose phase sequencing or block owner-authorized work.

## Build governance

- `docs/HORIZON_MASTER_MAP.md` and `docs/HORIZON_BUILD_LEDGER.md` are reference documents, not a mandatory phase gate.
- The owner may authorize any useful feature or integration directly; P0–P17 sequencing is not a prerequisite.
- Keep changes focused, preserve working modules, and do not label work DONE until it is verified.
- A module explicitly accepted as DONE/FROZEN remains protected unless the owner reopens it.
- The product direction is **CONTROL → OPTIMIZE → CAPITAL**.
- Product identity, Personal Workspace (B2C), Business Workspace (B2B), shared-platform boundaries,
  and non-negotiable capabilities are defined in `docs/HORIZON_CONSTITUTION.md`; do not redefine
  them in a feature prompt or remove a core capability as part of a refactor.
- `public.cases` is the owner-scoped case model. `platform_*` is legacy: no deletes, no destructive
  migrations, no new workflows on it; bridge it with thin adapters.
- GitHub `main` is the single source of truth. Render deploys it to production a few minutes after a merge.
- Load only the documentation relevant to the task. A phase declaration or context-loader run is optional and must not block owner-authorized work.

## Canonical agent skills

- The only editable skill source is `.agents/skills/`. Never create duplicate skills under `.openhands/skills/` or `.github/skills/`.
- After editing canonical skills, run `pnpm agents:sync`; commit the generated mirrors in `.claude/skills/` and `.clinerules/skills/` in the same PR.
- `pnpm skills:check` validates the canonical Agent Skills format; `pnpm agents:check` validates exact mirror parity and the repository MCP safety rules.

## Modules and local commands

- Before code search or refactoring, inspect `docs/CODEBASE-MAP.md` and `public/code-map/graph.json` for module locations and dependency direction; run `pnpm map:build` if either is missing or stale.
- Keep each source module at or below 500 lines. Split cohesive responsibilities before a module grows beyond that limit; generated output and dependencies are excluded from the architecture check.
- Avoid global mutable state and hidden process-wide state. Prefer instance/request-scoped state and pass dependencies explicitly; immutable constants are fine.
- `pnpm dev` starts the local app; `pnpm build` creates a production build.
- `pnpm lint`, `pnpm typecheck`, and `pnpm test` run the focused quality gates.
- `pnpm check-arch` enforces the module-size limit; `pnpm harness` runs typecheck, architecture check, and tests.
- After tests, always stop dev servers and Playwright/browser processes started by the agent; verify they exited without stopping user-owned services.
- Treat GitHub `main` as the single source of truth, but do not commit or push implementation work
  directly to `main`. Work on a focused task branch and use the repository's pull-request shipping
  flow. After a completed task, update `docs/PROJECT-STATUS.md` with the verified current state and
  checks in the same task branch/PR when the status materially changes.


## EU Workforce Welcome Desk integration work

For work touching `app/api/horizon/welcome-desk/**`, `components/welcome-desk/**`,
`lib/welcome-desk/**`, Welcome Desk migrations/RLS tests, or Metaview/Rippling-inspired work:

- Read `docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md` and
  `docs/welcome-desk/OPENCODE_COPILOT_HANDOFF.md` before editing. The audit is a code snapshot
  for its stated main commit, not proof of current production schema.
- Read `.github/instructions/welcome-desk-integration.instructions.md` when using Copilot.
- For this workstream, create a feature branch from current `main`; do not follow the generic
  direct-main workflow. Use a focused PR; do not merge without owner approval.
- Preserve `organizations` / `organization_members` as canonical tenancy and `public.cases`
  as the canonical case spine. Do not introduce a parallel tenant or onboarding system.
- Candidate review must be evidence-linked and human-reviewed. Never auto-reject or automatically
  advance a candidate. Do not put CVs, transcripts or interview notes in Live Ops messages.
- Distinguish repository migrations from production-applied migrations. Never infer production
  state without a verified schema ledger or owner-approved read-only audit.
- Treat open security review findings as unverified until tested in a disposable database.
  Preserve Art. 9 consent controls and all existing RLS boundaries.
- Do not claim Metaview, Rippling, automatic language detection, or candidate Agent Runs are
  integrated unless a tested implementation and vendor/API evidence exist.

The detailed implementation gates and required PR evidence are in the two documents above.

## Shipping

1. Work in the Git repository, never in a ZIP export. Create a focused task branch from the current
   `origin/main`; preserve pre-existing local changes and never commit implementation work directly
   to `main`.
2. Check before pushing: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test`, and `pnpm i18n:verify` when copy
   changes. A check that was not run is reported as not run.
3. Commit by file name, push the branch, open the PR, wait for CI.
4. When CI is green, do not merge on your own. The owner must explicitly approve the PR and request its
   merge. The request to implement a change is not approval to merge it. A schema change (migration), a
   new or changed RLS policy, a new environment variable and a
   production infrastructure change each need an approval of their own that names them — but that
   approval gates **only the production step** (running the migration, setting the variable), never the
   work itself. Do the whole job up to that line: write and commit the migration, prove it on a
   throwaway database, and leave a one-command apply path (see `.github/workflows/horizon-apply-migration.yml`).
   Then report exactly what is pending and the command that finishes it. A migration that is not yet
   approved is reported as "not applied, here is the command" — never as a blocker that stopped the
   task, and never left untested because it is not yet approved. Code that reads a not-yet-applied
   table must degrade to its previous behaviour, so merging the code first is safe.
5. If a command is blocked or fails, try once more with the obvious fix, then stop and say exactly what
   blocked it and what the owner can do. Do not retry the same thing three times.
6. If `git push` asks for the wrong account, use
   `git -c credential.helper= -c "credential.helper=!gh auth git-credential" push`.

## Hard stops

- Never read or print `.env*`, tokens, keys or customer data.
- The owner's interactive GitHub accounts and Codespaces sessions may use their own authenticated identities; all must follow the same branch/PR rules and none except the primary owner may bypass the ruleset. Truly unattended/headless writers must use a separate repository-scoped GitHub App identity, never the owner's personal credentials. Agents may prepare branches and PRs but must not merge, bypass reviews, or access production credentials.
- Never give an agent production database credentials through MCP. Both committed Supabase MCP configurations must remain project-scoped and `read_only=true`; production writes use the owner-approved GitHub Environment workflow only.
- No `git add .`, `git reset --hard`, `git clean`, force-push, or stash of someone else's work. Preserve
  pre-existing dirty changes; do not commit unrelated work.
- Do not weaken security or safety rules. Regulated statements keep their exact substance: HORIZON is not
  the insurer, no guaranteed premium or approval, no automated decision, affiliate links are marked, and
  privacy and consent texts stay accurate (see the cookie notice and the privacy page).
- Do not remove, hide, replace, or materially reduce a core product capability or `PRODUCT INVARIANT`
  defined in `docs/HORIZON_CONSTITUTION.md` without explicit written owner approval and a Constitution
  amendment.
- Do not install dependencies, rewrite the lockfile or upgrade tools without a reason tied to the task.
  Use the existing pnpm lockfile.
- One writer per module at a time.

## Human-facing prose

Website copy, labels, empty states, errors, e-mails and documentation prose in German, Bulgarian and
English follow the Humanizer standard (<https://github.com/blader/humanizer/blob/main/SKILL.md>); the
skill itself is not vendored. Prose only: never change code, identifiers, routes, prices, dates, URLs,
affiliate IDs or the meaning of legal text. Never invent facts, savings, guarantees or citations. Bulgarian
and German are written independently, not translated word for word.

## Anti-AI Design Rules

These rules are mandatory for every UI implementation and redesign.

Never use:
- Purple-to-blue, violet-to-indigo or cyan-to-magenta gradients, especially in heroes.
- Gradient text on headlines.
- Emojis in headings or as icons.
- Default Inter or system-font-only typography; use an intentional font pairing.
- Cards with colored left borders.
- Frosted-glass or backdrop-blur cards as the default.
- Three identical icon boxes in a row.
- Badge or pill above the headline.
- The same thin Lucide-style icons everywhere.
- Generic stock buttons.
- Global fade-in-on-scroll animation for every section.
- Cursor-following glow.
- Buttons that change only opacity on hover; include a real press state.
- Uneven or random spacing. Use only 4, 8, 16, 24, 32, 48, 64 and 96 px.
- Excessive em dashes.
- The buzzwords `unlock`, `seamless`, `elevate`, `revolutionize`, `supercharge`, `all-in-one` and `next-gen`.
- One italic serif word used for effect.
- Grain or noise texture as decoration.

Apply editorial premium techniques:
- Prefer 50-70% intentional empty space in a hero.
- Use oversized edge-to-edge or near-edge-edge display typography with one clean product cutout or real product screenshot.
- Keep product imagery on transparent or solid backgrounds; do not use 3D blobs or abstract gradients.
- Build a strong typographic hierarchy with calm body text.
- Use a real brand color or one restrained accent, never default indigo/violet.
- Use the fixed spacing scale only.
- Limit motion to 1-2 purposeful animations per page; never use global fade-ins.
- Make copy specific and concrete, not vague marketing language.
- Prefer editorial and magazine-like compositions over card grids.
- Use accent color only for the primary CTA, active states and 1-2 key KPIs.
- Do not add decorative blur, sparkle, glow or pulsing status dots.

Before finalizing UI, self-review:
- Is a forbidden purple, blue or violet gradient present? Remove it.
- Is there gradient text, an emoji, a decorative serif word or generic buzzword? Remove it.
- Does the hero have enough whitespace and exactly one strong focal point?
- Is spacing from the fixed scale?
- Is the accent restrained?

## Report

End a task with a few lines in Bulgarian: what changed, what was checked with exact numbers, what was not
run or is blocked, and the next step. This is the only required task report format.

## Adding a public page

A public page under `/{locale}/…` needs **five** touches, and a missed one fails silently:

1. `app/[locale]/[[...slug]]/page.tsx` — add the slug to the `pages` map. The localized catch-all is
   what makes `/{locale}/…` work; there are no per-locale route files.
2. `proxy.ts` — add the bare path (`/my-page`) to the static allowlist. **This one is easy to forget and
   fails as a `404` before the page ever renders**, so a page can build cleanly and still 404 in
   production. It is the most common miss.
3. `lib/seo/public-pages.ts` — the catch-all keys this table by the slug **joined with `/`, without a
   leading slash** (`"my-page"`, not `"/my-page"`). Give it BG and DE title/description.
4. `app/sitemap.ts` — add the path so both locales are listed.
5. `components/layout/global-header.tsx` — one `navLinks` entry drives both the desktop dropdown and the
   mobile sheet; add the matching label to both locale maps.

The catch-all renders `<Page />` with **no props**, so a page resolves its own locale via
`requestLocale()` from `lib/i18n/server-locale` rather than receiving it.

Keep visible copy in a `lib/…` module (not the component): the `i18n:hardcoded` scanner walks `app/` and
`lib/`, so copy living only in `components/` is not checked and can ship untranslated.

## Case lifecycle (important when touching cases)

`cases.horizon_status` is the canonical status and is advanced **only** through
`CaseEngineRepository.advanceTo` (which walks the transition table via `caseAdvancePath`). Callers pass
the status an *artefact* implies (`collecting_data`, `draft_ready`, `approved`, `action_ready`) and never
write `horizon_status` directly. Advancement is forward-only, so re-saving a draft or resending cannot
regress a case. `complete` and `reopen` are the only user-driven moves and live in
`lib/horizon/case/closure-actions.ts`. If you add an engine event that should move a case, add its target
to `CASE_ADVANCE_TARGETS` in `lib/horizon/case/lifecycle.ts` — a test in `advance.test.ts` proves every
target is reachable from a fresh case.

## System Steward (read-only monitoring)

`scripts/steward/` is a standalone Node tool (no npm deps, Node built-ins only) that monitors the
platform and writes a report artifact. It runs from `.github/workflows/horizon-steward.yml`, which is
**manual-trigger only** — there is no `schedule`, and adding one is a deliberate decision, not a default.

Three rules apply when changing it:

1. **Read-only is structural, not a promise.** Only `GET` is reachable: `stewardFetch` is the sole
   outbound call and the host allowlist (`STEWARD_ALLOWED_HOSTS`) is checked before every request.
   `guard.test.mjs` scans the sources for `POST`/`PUT`/`PATCH`/`DELETE`, for banned imports
   (`child_process`, mailers, DB clients), and asserts the forbidden-action list. Do not add a write path
   "temporarily"; add it to the forbidden list first and let the test fail.
2. **Legal status comes from the source, never the title.** Each entry in `LEGAL_SOURCES` declares what
   publishing there *means* (`enacted_and_promulgated`, `parliamentary_process`, …). A Bundestag item
   titled "Gesetz" is still not law. Changing a source's status is a legal claim — justify it.
3. **A missing source is reported, not hidden.** An unreachable source appears in
   `unavailableSources` and in the report's "unavailable" list, so the report never implies coverage it
   did not have. Same for a section with no data (product intelligence): it states the limitation instead
   of emitting an empty list or an invented number.

Reports are written to `steward-reports/` (gitignored) and uploaded as a workflow artifact. The workflow
fails if `git status --porcelain` is non-empty, which would prove a write occurred.

`node --test scripts/steward/*.test.mjs` runs the suite; network-dependent tests skip themselves when a
source is unreachable, so a restricted environment reports what it could not verify.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
