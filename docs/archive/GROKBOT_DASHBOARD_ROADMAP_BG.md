> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# GROKBOT ROADMAP — HORIZON PLATFORM ADMIN DASHBOARD
## ЦЕЛ: РАБОТЕЩА ОПЕРАТОРСКА КОНЗОЛА, НЕ ОЩЕ ЕДИН ПЛАН

**Repository:** \`tarifberatung24-blip/VZGplattform\`  
**Target route:** \`/bg/admin\` and \`/de/admin\`  
**Reference baseline:** current \`main\` as checked on 2026-12-09.  
**Existing design source:** \`docs/HORIZON_ADMIN_DASHBOARD_PLAN.md\`.

---

## 1. КАКВО ТОЧНО СЪЗДАВАМЕ

Създаваме **HORIZON Platform Admin Dashboard** — вътрешна конзола за собственика/оператора на платформата. Тя не е Welcome Desk на работодателя и не е клиентският Dashboard.

Целта е от едно място да се виждат:
- реалният брой регистрирани потребители и нови регистрации;
- реалният брой случаи и тяхното състояние;
- състоянието на HORIZON Agent Runs;
- грешки и оперативни събития;
- състоянието на наличните интеграции;
- директни преходи към вече съществуващите admin екрани.

Не показвай измислени KPI, placeholder числа или фалшиви графики. При липсващ източник показвай „няма данни / източникът не е конфигуриран“.

## 2. ИЗТОЧНИК НА ИСТИНАТА — ВЕЧЕ СЪЩЕСТВУВАЩ КОД

| За какво | Използвай |
|---|---|
| Admin access | \`lib/admin/access.ts\` → \`getAdmin()\` |
| Admin email allow-list | \`lib/admin/admin-emails.ts\` |
| Server-side admin reads / audit | \`lib/admin/journey.ts\` |
| Existing admin users UI | \`app/[locale]/admin/users/page.tsx\`, \`components/admin/**\` |
| User journey | \`app/[locale]/admin/users/[id]/page.tsx\` |
| Forum moderation | \`app/[locale]/admin/forum/page.tsx\` |
| Page editor | \`app/[locale]/admin/editor/page.tsx\` |
| Agent run records | \`lib/horizon/agent-runs/**\`, \`agent_runs\`, \`agent_steps\`, \`agent_run_events\` |
| Product telemetry | \`product_events\` |
| Admin audit | \`audit_events\` |
| User consent status | \`user_consents\` |
| Customer/case model | canonical \`public.cases\` and existing Supabase model |

**Existing plan to reuse:** \`docs/HORIZON_ADMIN_DASHBOARD_PLAN.md\`. It already describes the desired base44-style anatomy, available data sources and intended sections. Validate its assumptions against current \`main\`; do not recreate the analysis from scratch.

## 3. UI CONTRACT

### Shell
- One independent admin shell; do not reuse the customer sidebar as the admin sidebar.
- Left sidebar with compact icons + labels and clear active state.
- Header with page title, environment/status indicator and admin identity.
- Main content area with responsive card grid, tables and filters.
- Serious German B2B SaaS visual language; restrained surfaces, typography and spacing. No neon gradients, decorative animation or generic AI cards.
- Bulgarian and German copy. Default locale behavior remains consistent with the app.

### Navigation
Build only the working items below first. Do not add empty links for modules that do not exist.

1. **Overview** — new platform summary.
2. **Users** — existing \`/admin/users\`.
3. **Agents** — Agent Runs observability.
4. **Logs** — audit and product events.
5. **Forum** — existing \`/admin/forum\`.
6. **Page editor** — existing \`/admin/editor\`.

Later, add Data, Analytics and Integrations after their actual query sources and UX are ready. Settings may display configuration status only; never display secret values.

## 4. BUILD ORDER

### INCREMENT 1 — ADMIN ENTRY + SHELL + OVERVIEW

**Deliverable:** \`/{locale}/admin\` opens a real overview instead of 404.

1. Add the admin index route at \`app/[locale]/admin/page.tsx\`.
2. Add a shared admin layout/shell at \`app/[locale]/admin/layout.tsx\` and reusable UI under \`components/admin/**\` (reuse existing components where possible).
3. Reuse \`getAdmin()\` from \`lib/admin/access.ts\`. Preserve the existing non-admin behavior.
4. Use server-side Supabase access only; never pass service-role credentials to client components.
5. Render a first row of truthful KPI cards:
   - registered users;
   - new users in last 30 days;
   - cases total / by status;
   - agent runs by status;
   - client errors from \`product_events\`.
6. Add last-updated time and a clear no-data/error state.
7. Make \`/bg/admin\` and \`/de/admin\` responsive.

### INCREMENT 2 — OPERATIONAL VISIBILITY

**Deliverable:** operator can see what is happening without opening the database.

1. Users list — reuse existing screen and data functions.
2. Agent Runs table — status, created time, attempts, duration, error code and run reference. Do not display prompt or document content by default.
3. Logs — filter \`audit_events\` and \`product_events\` by date, action, module and severity.
4. Add links from Overview cards to the relevant screen.
5. Show source/query errors rather than silently converting them into zero counts.

### INCREMENT 3 — INTEGRATIONS / DATA / ANALYTICS

Start only after increments 1–2 work. These are additions, not blockers for the first useful dashboard.

- Integrations: show provider connected/configured status, not credentials.
- Data: case/document metadata and aggregates; no bulk display of document contents.
- Analytics: registration → onboarding → first case funnel using real \`product_events\`.
- Settings: configuration status (set/not set) and operational links only.
- Affiliate/Marketing: only when real reconciliation data is available.

## 5. OUT OF SCOPE FOR THE FIRST RELEASE

- No new DB tables or migrations for dashboard KPI.
- No new admin role system; reuse \`getAdmin()\`.
- No customer-facing navigation changes.
- No destructive admin actions.
- No secret values in UI, API payloads, logs or browser network responses.
- No billing or revenue claims without an implemented payment/subscription source.
- No empty pages presented as completed modules.

## 6. ACCEPTANCE CHECKLIST

- [ ] \`/bg/admin\` loads for an allowed admin.
- [ ] \`/de/admin\` loads for an allowed admin.
- [ ] Non-admin cannot read admin data.
- [ ] Existing Users, User Journey, Forum and Editor pages still work.
- [ ] KPI cards use live/real query results, not constants.
- [ ] Missing data source is shown as unavailable, not zero.
- [ ] Agent Runs list shows operational metadata only.
- [ ] Logs can be filtered.
- [ ] No server-only key or secret reaches client code.
- [ ] No schema migration was introduced.
- [ ] Responsive desktop and mobile layout.
- [ ] Small relevant checks run and reported accurately.

## 7. GROKBOT EXECUTION PROMPT — COPY THIS

\`\`\`text
You are implementing the HORIZON Platform Admin Dashboard in
tarifberatung24-blip/VZGplattform.

Read, in this order:
1. AGENTS.md
2. 00_PROJECT_CONTROL_CENTER.md
3. docs/GROKBOT_DASHBOARD_ROADMAP_BG.md
4. docs/GROKBOT_FIRST_FIX_PATHS_BG.md

Work on the platform Admin Dashboard at /bg/admin and /de/admin.
Do not confuse it with the existing employer dashboard at
/{locale}/welcome-desk/standort or the customer dashboard at /{locale}/dashboard.

Start from the existing code:
- lib/admin/access.ts
- lib/admin/admin-emails.ts
- lib/admin/journey.ts
- app/[locale]/admin/users/**
- app/[locale]/admin/forum/**
- app/[locale]/admin/editor/**
- components/admin/**
- lib/horizon/agent-runs/**
- docs/HORIZON_ADMIN_DASHBOARD_PLAN.md

Implement increment 1 completely, then increment 2. Reuse existing data and services.
No new DB tables, migrations, admin-role system, new dependencies or duplicated dashboards.
Do not show secrets or customer document content.
Do not crawl the whole repository. Inspect exact imports and query sources only as needed.
Run only the smallest relevant tests/checks and report changed paths, actual behavior,
checks run, and whether Production was touched.
\`\`\`

## 8. COMPLETION REPORT FORMAT

GrokBot must return:
- **Delivered:** what the admin can now do.
- **Files changed:** exact repository-relative paths.
- **Data sources:** tables/services used by each KPI.
- **Validation:** exact commands and pass/fail.
- **Production:** explicitly state whether any production data or configuration was changed.
- **Remaining:** only concrete, verified gaps.
