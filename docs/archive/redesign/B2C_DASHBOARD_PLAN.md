> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# B2C Dashboard — radical simplification plan

**Branch:** `redesign/b2c-dashboard-simple`  
**Base:** `main` @ `e88b894`  
**Scope:** consumer home screen only. No backend, DB, auth or legal changes.

Test users described the B2C dashboard as "very hard to use, too many confusing texts and functions". The goal is one clear screen: greeting, four entry points, the open cases, and everything else behind **Mehr**.

---

## 0. Findings — what exists today

### B2C dashboard routes

| Route | File | Notes |
|---|---|---|
| `/{locale}/dashboard` | `app/dashboard/page.tsx`, re-exported by `app/[locale]/dashboard/page.tsx` | The consumer home. Server-loads profile, contracts, documents, deadlines, cases, savings. |
| `/{locale}/dashboard?view=mehr` | `app/dashboard/page.tsx` (view switch) | Overflow view for everything that left the home screen. It is a view of the same page, not a nested route, because `proxy.ts` only serves allow-listed paths. |

The authenticated chrome comes from `components/finance/workspace-shell.tsx` (`isKintexWorkspacePath` in `lib/kintex-navigation.ts` matches `/dashboard`). Navigation destinations come from `lib/navigation/horizon-nav.ts`.

### Components on the old dashboard

| Component | Role |
|---|---|
| `components/dashboard/vzg-dashboard.tsx` | The page shell and block order. |
| `components/dashboard/dashboard-hero.tsx` | Greeting + 3 one-click actions + guest-case claim. |
| `components/dashboard/floating-helper.tsx` | Fixed "write us" CTA. |
| `components/one/attention-list.tsx` | "What needs you now" list. |
| `components/one/personal-case-center.tsx` | Cases with 3 tabs (processing / drafts / done). |
| `components/one/personal-document-center.tsx` | Documents with next step. |
| `components/dashboard/your-value-card.tsx` | Deadlines, savings, Grundversorgung. |
| `lib/one/copy.ts`, `lib/dashboard/attention.ts` | Copy and tested attention model. |

### Welcome Desk design system (EU-Workforce)

Located in `app/[locale]/welcome-desk/**` and `components/welcome-desk/**`:

- Canvas `bg-[#F8FAFC]`, white cards `rounded-xl border border-slate-200 bg-white`.
- Small uppercase labels, `text-sm font-semibold text-slate-900` titles, `text-slate-500/400` muted text.
- KPI tiles with a `rounded-lg bg-slate-100` icon well, `tabular-nums` values.
- Dark accent `bg-[#111827]` for the primary button.
- Two-column mobile-first grids, hairline dividers (`divide-slate-100`).
- The `CARD` token was local to `components/welcome-desk/manager/overview.tsx`.

**Extraction:** `components/ui/desk.tsx` now owns the shared tokens and primitives
(`deskPage`, `deskRail`, `deskCard`, `DeskCard`, `DeskPageHeader`, `DeskActionCard`,
`DeskStatusBadge`, `DeskSectionHeader`, `DeskEmpty`). The Welcome Desk manager
overview imports `deskCard` instead of keeping its own copy, and the new B2C
dashboard and Mehr page use the same primitives.

---

## 1. KEEP / MOVE / REMOVE

| Block / feature | Decision | Where it lives now |
|---|---|---|
| Greeting with first name | **KEEP** | Dashboard header |
| Guest-case claim (`/api/service-requests/claim`) | **KEEP** | Small status line on the dashboard (functionality preserved) |
| Start a new case (guide intents) | **KEEP** | "Neuer Fall" action card → `/guide` |
| Open cases list | **KEEP (simplified)** | One compact list, status badge + one next step, max 5 |
| Documents upload / review | **KEEP** | "Dokumente" action card → `/documents` (review count shown) |
| Help | **KEEP** | "Hilfe" action card → `/forum` |
| Deadline / cancellation attention list | **MOVE** | `/dashboard?view=mehr` |
| Document center with per-file next step | **MOVE** | `/dashboard?view=mehr` entry + `/documents` |
| Value card (deadlines, savings, Grundversorgung) | **MOVE** | `/dashboard?view=mehr` |
| All other workspace destinations (contracts, taxes, profile, security, SCHUFA, Inkasso, Vollmacht, email, forum) | **MOVE** | `/dashboard?view=mehr` link groups, backed by `navGroups` |
| Case tabs (processing / drafts / done) | **REMOVE** | Replaced by one ordered list; backend data unchanged |
| Hero "explain letter / cancel contract / check SCHUFA" trio | **REMOVE** | Replaced by the four core actions; the destinations still exist |
| Floating "write us" CTA | **REMOVE** | "Hilfe" card + Mehr page |
| 21-word legal footer on the home screen | **MOVE** | Short disclaimer on `/dashboard?view=mehr` |
| `dashboard-hero.tsx`, `floating-helper.tsx` | **REMOVE (files)** | No imports left; no backend or route removed |

No API, table, route or backend feature was deleted.

---

## 2. Word count before vs after

Counting user-visible words in the rendered default state of each page (German),
including headings, card labels, empty states and helper text, excluding user
data such as a case title or a person's name. Dynamic rows counted at a typical
state (two open cases, no review, no attention items) so the comparison is fair.

| Page | Before | After | Change |
|---|---:|---:|---:|
| `/dashboard` (home, DE, 2 open cases, nothing else) | 108 | 24 | **−78 %** |
| `/dashboard` (home, DE, with the old value card / attention list) | ~236 | ~31 | **−87 %** (estimate) |
| `/dashboard` (empty state, DE) | 100 | 18 | **−82 %** |
| `/dashboard` (empty state, BG) | 90 | 18 | **−80 %** |
| `/documents` header | 10 | 5 | −50 % |
| `/vertraege` header | 10 | 5 | −50 % |
| `/dashboard?view=mehr` (new overflow page) | 0 | ~85 | new page; hosts the moved blocks |

Measured by rendering the real component tree (static markup, word count, user data removed) on main vs this branch. The cut is on the screen test users actually land on. The
overflow page is intentionally allowed to carry the secondary detail; it is
never the first screen.

Copy rules applied: headings ≤ 4 words, card hints ≤ 1 short sentence,
no explanatory paragraphs on the home screen, no legal/technical jargon,
no internal names.

---

## 3. Implementation notes

- New primitives: `components/ui/desk.tsx` (see §0).
- New home: `components/dashboard/vzg-dashboard.tsx` rewritten.
- Case list: `components/one/personal-case-center.tsx` simplified; next step
  derived from the canonical case status via `caseNextStep()` in
  `lib/one/personal-center.ts` (no guessed status).
- Overflow page: `components/dashboard/dashboard-more.tsx` +
  `app/dashboard/page.tsx` (`?view=mehr`).
- `components/one/attention-list.tsx` and
  `components/dashboard/your-value-card.tsx` re-skinned to the desk language.
- Messages: `dashboard` namespace replaced; `dashboardMore` added; removed
  unused dashboard keys. `de.json` and `bg.json` keep identical keys.
  Legal namespaces were not touched.
- Redirects: no route moved, so no redirect needed. `/dashboard` and the new
  `/dashboard?view=mehr` both exist. `/dashboard?view=mehr` uses the same auth and
  onboarding guards as `/dashboard`.

---

## 4. Checks run

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npx eslint .` | 0 errors (6 pre-existing warnings in unrelated files) |
| `npx vitest run --exclude 'scripts/**' --exclude 'ops-console/**'` | 293 files / 2804 tests pass |
| `npm run build` | pass |
| `node scripts/i18n-check.mjs` | pass (686 keys, parity de/bg) |

Raw `npx vitest run` also collects the `scripts/**` and `ops-console/**`
`node:test` files and reports 23 "No test suite found" failures; the repo's own
`npm test` script excludes those paths, and they are unrelated to this change.

Screenshots were not captured: the dashboard requires a live authenticated
Supabase session and no local `.env` / test account is available in this
workspace. The route builds and renders only after login.
