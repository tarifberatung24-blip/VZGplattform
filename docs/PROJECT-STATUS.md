# PROJECT STATUS — VZGplattform

**Updated:** 2026-12-06
**Branch of record:** `main`
**Product direction:** CONTROL → OPTIMIZE → CAPITAL

## Platform / Платформа

VZGplattform is the codebase for **HORIZON by VZG**, a B2B + B2C SaaS operating system for financial and administrative workflows. B2C supports individuals; B2B provides business workspaces and team operations. The platform connects cases, documents, contracts, deadlines, workflows and human approvals while keeping business rules in domain modules.

VZGplattform е кодовата база на **HORIZON by VZG** — B2B + B2C SaaS операционна система за финансови и административни процеси. B2C обслужва физически лица, а B2B предоставя работни пространства за бизнеси и екипи. Платформата свързва случаи, документи, договори, срокове, процеси и човешки одобрения; бизнес правилата остават в домейн модулите.

## Technology / Технологии

- Next.js 16.3.3 (App Router), React 19, TypeScript 5.7
- Tailwind CSS 4, Base UI primitives, localized BG/DE interface
- Node.js 22 (`.nvmrc`; package engine `>=22.13 <23`)
- pnpm 10.34.9
- Supabase for authentication, data and storage; Vitest for tests

## Completed / Завършено

- New morphing SaaS OS shell sidebar: 68px collapsed / 280px expanded desktop modes, warm frosted surface, active-tab rail merge, workspace switcher, search, mobile drawer and badge-compatible notification mailbox.
- `components/ui/sidebar.tsx` is now a 26-line compatibility wrapper; the sidebar implementation is split into `components/saas-shell/` modules under the 250-line limit.
- Added `framer-motion` for purposeful sidebar morphing and layout animation.
- Repository-wide agent instructions now include mandatory Anti-AI Design and Editorial Premium rules for UI work.
- Repository business logic split into **8 domain modules**, with an architecture check and a size ratchet.
- Interactive **3D code map** and dependency graph are generated from source imports.
- Cleanup removed **39 confirmed unreachable UI components** and **8 unused dependencies**; locale/UI copy was trimmed without removing dynamic action labels.
- Cleanup and Codespaces build-heap change are merged into `main`.
- Current verified `pnpm harness`: typecheck and architecture check pass; **261 test files pass, 1 is skipped; 2,602 tests pass, 8 are skipped**.
- Current code map: **809 modules, 2,206 internal import links**.
- Production build is not yet verified in this environment: previous `pnpm build` attempts were terminated with exit 143.

Завършено:

- Бизнес логиката е разделена в **8 домейн модула**, с архитектурна проверка и ограничение за размер на модулите.
- Има интерактивна **3D карта на кода** и генериран граф на зависимостите.
- Почистването премахна **39 потвърдено недостижими UI компонента** и **8 неизползвани зависимости**; динамичните етикети за действия са запазени.
- Почистването и настройката за heap паметта в Codespaces са обединени в `main`.
- Последният `pnpm harness` мина: typecheck и архитектурната проверка са успешни; **261 тестови файла минаха, 1 е пропуснат; 2 602 теста минаха, 8 са пропуснати**.
- Текуща карта: **809 модула, 2 206 вътрешни import връзки**.
- Production build още не е потвърден в тази среда: предишните `pnpm build` опити бяха прекратени с exit 143.

## Branch audit / Одит на клоновете

- On the 2026-12-06 snapshot, all **24 remote branch refs** were reviewed; local `main` matched `origin/main` at `3f5dd4b` before the documentation edits.
- The changes in merged PRs were already represented in `main`; no additional application feature was safely missing to merge.
- Deleted **13 remote refs**: 12 whose tip exactly matched a merged PR head, plus one duplicate alias. Deleted **3 corresponding local refs**. The two linked Welcome Desk worktrees remain intact.
- **11 remote refs remain** including `main`: 2 branches with open PRs (#251 and #248), 1 closed unmerged PR branch (#214), and 7 branches with unique or divergent changes retained for review. Those 7 were neither force-merged nor deleted.
- The health-endpoint branch was not integrated because it replaces the shared platform-status path and ignores saved connector configuration. Kfz changes are unreleased visual concepts, not missing application functions, and remain available for product review.
- Both documentation commits are on `origin/main`. GitHub CI run **#729** passed, including repository lint, typecheck, tests, Agent Skills, i18n, and production build; the follow-up status update also passed CI run **#730**.

- Control Tower е прегрупиран по спешност (Нуждае се от внимание, В процес, Предстоящи, Завършени) с човешки BG/DE статуси, ясни празни състояния и ориентири за риск/спестяване от `lib/roi/germany-benchmarks.ts` (Destatis 2025, BA, Bundesnetzagentur 2025, §2a Abs.1 SchwarzArbG / §2 Abs.1 NachwG).
- Добавени са reusable AI компоненти `components/ai/ai-disclosure.tsx` и `components/ai/ai-output-actions.tsx` (копиране, нов опит, полезно/неполезно, предупреждение за проверка) и са интегрирани в AI търсенето и case assistant; скрит е суровият adminCode.
- В `messages/bg.json` и `messages/de.json` е унифициран бранд субтитълът (Global Intelligence от/ von VZG), премахнати са AI-хайп заглавия на услуги и техническият GROQ_API_KEY текст е заменен със спокойно потребителско съобщение; ключовете са в паритет.

## Проверки за тази актуализация

- `git diff --check` — успешно.
- `pnpm exec tsc --noEmit` — успешно.
- `pnpm test` — **261 тестови файла минаха, 1 е пропуснат; 2 602 теста минаха, 8 са пропуснати**; допълнителните Node тестове: **197 минаха, 0 неуспешни**.
- Локалният `pnpm lint` засече 11 `no-require-imports` грешки в Codespace-only `.claude/helpers/*.cjs` и 3 предупреждения в несвързани файлове. С тези локални помощници изключени: 0 грешки, 3 предупреждения. GitHub CI lint премина успешно.
- Локално не са изпълнявани `pnpm build` и `pnpm i18n:verify`; двата gate-а преминаха в GitHub CI run **#729**.
- Push към `origin/main` завърши успешно; синхронизацията и чистото работно дърво бяха потвърдени.

## Legacy modules / Стари модули

`scripts/check-arch.mjs` lists these `LEGACY_MAX_LINES` exceptions; refactor them incrementally below the 500-line limit:

| Module | Current legacy limit (lines) |
|---|---:|
| `components/guide/case-workspace.tsx` | 545 |
| `components/inkasso/inkasso-wizard.tsx` | 541 |
| `components/marketing/letter-envelope.tsx` | 533 |
| `components/ui/sidebar.tsx` | 726 |
| `components/vollmacht/vollmacht-center.tsx` | 683 |
| `components/welcome-desk/standort-panel.tsx` | 693 |
| `lib/admin/ui-copy.ts` | 578 |
| `lib/horizon/agent-runs/repository.ts` | 645 |
| `lib/horizon/ai/operating-agents.ts` | 586 |
| `lib/horizon/business-consultant/health-score.ts` | 534 |
| `lib/horizon/business-consultant/service.ts` | 612 |
| `lib/ratgeber/topics-authorities.ts` | 696 |
| `lib/ratgeber/topics-everyday.ts` | 555 |
| `lib/scanner/vision.ts` | 743 |
| `scripts/steward/report.mjs` | 542 |

These are tracked refactoring exceptions, not approval to remove functionality.

## Next stage / Следващ етап

**SaaS OS Dashboard redesign** for B2B + B2C:

1. Define shared navigation and shell patterns for personal and business workspaces.
2. Map each dashboard route to its UI components and domain services before replacing screens.
3. Keep domain logic, authorization, consent and regulated copy stable while iterating on presentation.
4. Validate route coverage, responsive behavior, accessibility, localization and existing workflows.

Следва **редизайн на SaaS OS Dashboard за B2B + B2C**: първо обща навигация и shell, после карта на route → UI → домейн услуги, след което поетапна подмяна само на изгледите. При това се запазват бизнес логиката, достъпът, съгласията, правните текстове и работещите процеси.
