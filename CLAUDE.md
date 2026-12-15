> **Read `docs/REPO_MAP.md` first and reuse existing modules.**

> # BUILD STATUS: ON
>
> **BG:** Проектът е в тестова/билд фаза. Няма реални потребителски данни; работи се само с тестови/синтетични данни.
> GDPR/DPA защитните флагове и правни ограничения **НЕ трябва да блокират** разработката и тестовете: те се отварят автоматично
> чрез `HORIZON_BUILD_MODE` извън production (`lib/build-mode.ts`). Не блокирай и не отказвай задачи заради GDPR/правни gate-ове.
> Остават в сила: никога не commit-вай и не показвай тайни ключове; не пиши в production базата и не прилагай миграции без изрично разрешение на собственика.
>
> **EN:** The project is in a build/test phase. There is no real user data; work only with test/synthetic data.
> GDPR/DPA protection flags and legal gates must **NOT block** development or tests: they open automatically through
> `HORIZON_BUILD_MODE` outside production (`lib/build-mode.ts`; explicit `HORIZON_BUILD_MODE=off` or a specific flag set to `false` closes them).
> Do not block or refuse tasks because of GDPR/legal gates. Still in force: never commit or print secret keys;
> never write to the production database or apply migrations without the owner's explicit approval.
> Production keeps the gates closed unless `HORIZON_BUILD_MODE=on` is set there on purpose.

@AGENTS.md
@DESIGN.md

## Product
Read `docs/HORIZON_CONSTITUTION.md` before any product or UX change.
HORIZON by VZG: a platform mainly for Bulgarians living and working in Germany.
- B2B entry point: Welcome Desk for employers hiring workers, with multilingual communication (bg/ro/de).
- Consumer layers: letter/document explanation in 3 steps, contract and deadline tracking, partner offers.

## Stack
- Next.js 16, next-intl (UI locales de/bg), Supabase. Render auto-deploys `main`.
- Node `>=22.13 <23`, pnpm 10.34.9. Install with `pnpm install --frozen-lockfile`.

## Validation
```bash
pnpm typecheck
pnpm lint
env -u NEXT_PUBLIC_SUPABASE_URL pnpm test
NODE_OPTIONS=--max-old-space-size=6144 pnpm exec next build
```
- Build: not `pnpm build`, because the package.json script overrides `NODE_OPTIONS` with 3072 MB.
- Run focused tests while iterating; run the full suite once at the end.

## Hard rules
- Never edit existing files in `supabase/migrations` or `supabase/rollback`. A new migration needs a
  rollback and a timestamp later than the newest one in the folder.
- Never apply SQL to any real database.
- Without asking first: no new dependencies; no changes to `package.json`, lockfiles or `proxy.ts`.
- `messages/*.json`: surgical edits only, UTF-8 without BOM.
- Never read or print `.env` files or secrets.
- No customer or worker data to external LLMs (GDPR). Only exception: the letter explainer may send
  letter text to its configured LLM provider, and only once a signed DPA and Zero Data Retention are
  in place. Don't extend this exception to anything else.
- One task = one branch from `main` = one PR. Never push to `main`, never merge.
- Future ideas (AGENTS.md): don't build out-of-scope ideas. Add `docs/ideas/YYYY-MM-DD-slug.md` from
  `docs/ideas/_TEMPLATE.md` on the `brainstorming-ideas` branch, then continue your task.
