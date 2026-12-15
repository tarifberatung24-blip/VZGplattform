> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# HORIZON — Анализ на `main` и план за Admin Dashboard (base44-стил)

> Статус: **идеен и планов документ. Не отваря фаза, не разрешава код.** Целта е да опише
> фактите от `main`, да сравни HORIZON с екрана от base44 (приложеното изображение) и да даде
> изпълним план. Schema, RLS и нови environment променливи изискват изрично одобрение поотделно.
>
> База: `origin/main` @ `9db2bf2` (Merge PR #186). Всички числа и пътища по-долу са проверени в кода.

---

## 0. Какво показва приложеното изображение (base44 app dashboard)

Екранът е **dark-mode конзола** на продукт-билдър (base44). Анатомията, която трябва да се
пресъздаде, е подредбата, не конкретните секции на base44:

| Зона | Съдържание в изображението |
| --- | --- |
| **Ляв sidebar** | Search поле; вертикален списък: Overview (активен), App Users, Data, Analytics, Marketing, Domains, Integrations, Security, Code, Agents, Workflows *(badge „New")*, Emails, Logs, API, Settings, MCP. Икона + етикет на всеки ред; активният ред е с по-светъл фон и тънка цветна лента отляво. |
| **Top bar** | Табове Preview / Dashboard; дясно: аватар, `…`, „👑 Upgrade" (оранжев текст), „Publish" (оранжев бутон). |
| **Status bar** | 🌐 `https://…base44.app` + бутон „Connect domain" + затварящ X. |
| **Заглавна зона** | Голямо заглавие с моливче за редакция; бутони „Earn credits", „View usage", `…`. |
| **Карти** | Двуколонна решетка от карти: **App Visibility** (dropdown Public), **Invite Users** (Copy Link / Send Invites), **Platform Badge** (Hide Badge) — всяка с описание под заглавието. |

Ключовият модел, който си струва да се копира: **един вертикален sidebar с групирани секции
(икона + етикет + badge), заглавна зона с действия, и съдържание от карти с KPI/таблици.**
Секциите на base44 (Domains, Marketing, Platform Badge) са специфични за неговия продукт и
**не се копират** — те се заменят с HORIZON-ските повърхности.

---

## 1. Анализ на `main` — фактите

### 1.1 Маршрутизация (важна особеност)

Няма отделни файлове за всеки език. Цялата локализирана повърхност минава през **един catch-all**
`app/[locale]/[[...slug]]/page.tsx`, който държи `pages: Record<string, ComponentType>`
(ред 54) и рендира съответния root `app/*/page.tsx` без props.

- **Публични маршрути:** `/`, `/anspruch`, `/kindergeld`, `/za-nas`, `/service-center`, `/pricing`,
  `/contact`, `/security`, `/versicherungen`, правни (`/datenschutz`, `/agb`,
  `/impressum`, `/widerruf`, `/affiliate-hinweis`), `/anfrage`, `/zayavka`, `/app`, `/ratgeber/[slug]`,
  `/vorlagen/[slug]`, `/p/[slug]`, `/angebote/**`, `/go/[offer]`.
- **Продуктови (authenticated) маршрути:** `/dashboard`, `/protected`, `/control-tower`, `/business`,
  `/sentinel`, `/assistant`, `/documents`, `/vertraege`, `/steuer(/**)`, `/finanzamt`, `/finanzbildung`,
  `/email-generator`, `/profil`, `/konto/sicherheit`, `/forum`, `/guide(/**)`, `/pruefung`, `/schufa`,
  `/kosten-senken`, `/onboarding/**`.
- **Админ маршрути днес:** `/admin/editor`, `/admin/forum`, `/admin/users`, `/admin/users/[id]`.
  **Няма `/admin` индекс** — `/{locale}/admin` в момента дава 404.
- **API:** 82 файла `route.ts` под `app/` (78 в `app/api/**`); `app/api/horizon/**` е 25 от тях (agent-runs, business-consultant,
  cases, sentinel, alpha-team, ai/agents).

### 1.2 Автентикация и права — решаващо за dashboard

| Концепция | Къде е дефинирана | Как се налага |
| --- | --- | --- |
| **Admin** | `lib/admin/access.ts:8` `getAdmin()` → email от env allow-list (`lib/admin/admin-emails.ts`, `ADMIN_EMAILS \|\| EDITOR_ADMIN_EMAILS`) | Страниците отговарят `notFound()` (404); server actions (напр. `lib/forum/actions.ts`) проверяват `getAdmin()` |
| **Operator (shared secret)** | `lib/affiliate/operator-auth.ts` (`x-horizon-operator-secret`) | 401/503; „disabled when unset, not open when unset" |
| **Cron secret** | `app/api/notifications/run/route.ts` (`x-horizon-cron-secret`) | 401 |
| **Workspace роли** | `lib/commercial/workspace.ts:34` `WORKSPACE_ROLES = ["owner","admin","member","viewer"]` | **Чисто in-memory, нула консуматори, няма DB таблица** |
| **План/tier** | `lib/commercial/plans.ts:20` `PRODUCT_TIERS` | Чист каталог; **няма DB колона** `plan/tier/entitlement` в нито една миграция |

**Изводи, които определят целия план:**
1. Няма DB роля „admin"/„staff" — `grep -iw staff` е празен. Единственият enforced admin е
   **email allow-list от environment**.
2. Cross-tenant „admin вижда всичко" **съзнателно е отказано**: `lib/commercial/workspace.ts:14-17`
   — „There is no 'admin sees all' branch, because that is where cross-tenant leaks come from."
3. Затова всеки admin dashboard, който чете чужди данни, **трябва да минава през service-role**
   клиент (вече установеният модел `createJourneyDb()` / `createAdminClient()`), не през RLS.

### 1.3 Модел на данните

- **Каноничен `public.cases`** (`supabase/migrations/20260909112037_kintex_assistant_baseline.sql`):
  `profiles`, `cases`, `source_documents`, `document_pages`, `case_messages`, `extracted_facts`,
  `correspondence_drafts`, `approvals`, `tasks`, `audit_events`, `usage_counters`.
- **Legacy `platform_*`** (`20260912134830_platform_schema_additive.sql`) — без нови workflow-и.
- **HORIZON domain:** `agent_runs`, `agent_steps`, `agent_run_events`
  (`20261107000000_horizon_agent_runs_engine.sql`); `business_profiles` (`20261107120000`);
  `business_diagnoses`, `business_playbook_actions`, `business_documents`, `business_finance_entries`
  (`20261108120000`).
- **Feature таблици:** `product_events`, `user_consents` (`20261011140000`), `user_notifications`,
  `notification_preferences` (`20261011120000`), `forum_*` (`20261019100000`), `site_pages`,
  `user_email_connections`, `inkasso_cases`, `kindergeld_cases`, `optimize_sessions` и др.
- **Owner scoping:** навсякъде `owner_id uuid not null references auth.users(id)`; RLS представителна
  политика (`20260909112037…:29`):
  `create policy cases_read_own on public.cases for select to authenticated using ((select auth.uid())=owner_id);`
  Composite FK пази срещу cross-owner: `foreign key (case_id, owner_id) references public.cases(id, owner_id)`.
- **Affiliate таблици** са само service-role, без policy.

### 1.4 Какво вече може да се показва (наблюдаеми източници)

| Източник | Какво дава | Как се чете |
| --- | --- | --- |
| `audit_events` (`actor_id, case_id, action, metadata`) | всяко админ действие се логва: `admin.view_user_list`, `admin.view_user_journey` (`lib/admin/journey.ts:37,60`) | service-role |
| `product_events` (`page_view`, `client_error`; module/step/code/session/locale) | journey лог, „последно място", грешки | service-role |
| `user_consents` (`purpose, granted, text_version`) | съгласия | service-role |
| `agent_runs` + `summarizeRuns()` (`lib/horizon/agent-runs/repository.ts:245`) | агрегат „counts only, never content" — byStatus, total, retrying, blocked | owner-scoped (или service-role за глобален изглед) |
| `agent_run_events`, `agent_steps` | agent observability | owner-scoped |
| `user_notifications`, `notification_preferences` | нотификации | owner-scoped |
| affiliate таблици | приходи/статуси | service-role |

### 1.5 Какво вече съществува като admin UI

- `app/[locale]/admin/users/page.tsx` — списък потребители, гейтнат с `getAdmin()`, `noindex`.
- `app/[locale]/admin/users/[id]/page.tsx` — journey на един потребител.
- `app/[locale]/admin/forum/page.tsx` — модерация.
- `app/[locale]/admin/editor/page.tsx` — Puck редактор, гейтнат с `getEditorEmail()`
  (`lib/puck/pages.ts:16`).
- `components/admin/{users-view,user-journey-view,labels}.ts` — UI.
- `/{locale}/control-tower` — **клиентската** (owner-scoped) контролна кула, не админска.
- `scripts/steward/**` — read-only мониторинг (без маршрут).

**Тоест: има разпръснати admin страници, но няма единна admin конзола и няма `/admin` вход.**

---

## 2. Gap анализ: base44 екранът срещу HORIZON

| base44 секция | HORIZON еквивалент | Състояние |
| --- | --- | --- |
| Overview | Admin **Overview** (нови KPI: потребители, случаи, разходи, agent runs, приходи) | **липсва** |
| App Users | `/admin/users` + journey | **има**, трябва обвивка и KPI |
| Data | Таблици/износи (`cases`, `documents`, `agent_runs`) | **липсва** |
| Analytics | `product_events`, `usage_counters`, `commercial/analytics.ts` | частично (само client) |
| Marketing | Affiliate приходи/кампании | **липсва** |
| Domains | — (неприложимо) | — |
| Integrations | `provider_integrations`, connector registry | липсва UI |
| Security | `user_consents`, audit, MFA/сесии | частично |
| Code | — (неприложимо) | — |
| Agents | `agent_runs` / `agent_steps` observability | **има API**, няма UI |
| Workflows | `agent_runs` dispatch, cron workflows | частично |
| Emails | `user_email_connections`, `user_notifications` | липсва UI |
| Logs | `audit_events`, `product_events` | **има данни**, няма UI |
| API | `app/api/**` (78 route handlers) | няма каталог UI |
| Settings | env/конфигурация (read-only изглед) | липсва |
| MCP | `mcp_config` (виж конфигурацията на средата) | липсва UI |

**Най-голямата дупка:** няма единна admin обвивка (sidebar + заглавна зона + KPI карти), и няма
глобален (service-role) изглед върху данните, защото RLS е строго owner-scoped.

---

## 3. Предложения за подобрения (приоритизирани)

### P0 — предпазни (преди всеки admin екран)
1. **Един вход за admin.** `/{locale}/admin` индекс + `admin/layout.tsx` обвивка. Без него всяка
   нова секция е още един изолиран остров.
2. **Ясна граница на достъпа.** `getAdmin()` остава единственият гейт; всяка admin страница
   отговаря `notFound()` (404) за не-админ, никога 403. Всяко четене на чужди данни минава през
   **service-role** и записва `audit_events` ред (`admin.*`), както вече прави `lib/admin/journey.ts`.
3. **`robots: noindex` + изключване от sitemap** за целия `/admin` (частично има).
4. **Без нови таблици за MVP.** Dashboard-ът чете съществуващото; нови агрегатни таблици само ако
   измереното натоварване го изисква.

### P1 — висока стойност, ниска цена (само четене)
5. **Admin Overview** с KPI от вече съществуващи източници: брой потребители (`auth.admin.listUsers`),
   нови регистрации за 30 дни, случаи по статус (`cases`), чакащи одобрения
   (`summarizeRuns().byStatus.awaiting_approval`), agent runs по статус, грешки (`product_events`
   `client_error`), приходи (affiliate).
6. **Unified Logs** екран над `audit_events` + `product_events` с филтри (дата, action, module).
7. **Agent Runs** екран — таблица `agent_runs`/`agent_steps` (status, attempts, duration, error code),
   без съдържание (само референции), точно както го описва `contract.ts`.
8. **Consent & Security** екран над `user_consents` + MFA/сесии статус.

### P2 — средна стойност
9. **Data екран** — разглеждане/експорт на `cases`/`documents` метаданни (не съдържание).
10. **Analytics** — `usage_counters` + `product_events` агрегати (funnel: регистрация → онбординг → първи случай).
11. **Integrations** — статус на `provider_integrations`, email връзки, connector registry (read-only).
12. **API каталог** — списък на route handlers с метод и описание (генериран, не ръчен).

### P3 — само с изрично одобрение
13. **Marketing/Affiliate** — приходи и кампании (изисква affiliate данни и легална проверка на
    показваното).
14. **Settings** — изглед на env конфигурацията **без стойности на тайни** (само дали е зададена).
15. **MCP/Plugins** — каталог на конекторите и статус.

### Кръстосани подобрения (не само dashboard)
16. **Премахни дублирането на „admin-like" логика.** `lib/admin/*` и `lib/commercial/workspace.ts`
    описват роли по два несвързани начина. Единият (workspace) е мъртъв — или се свързва с реална
    DB роля, или се маркира ясно като бъдещ, за да не подвежда.
17. **Един source of truth за admin навигацията.** Днес има `lib/navigation/horizon-nav.ts`
    (клиентски) — admin-ът заслужава свой `lib/admin/nav.ts`, за да не влезе вътрешен инструмент в
    клиентския sidebar.
18. **Един `getAdmin()` за всичко.** `getEditorEmail()` и `getAdmin()` са два гейта — сведи до един
    или документирай защо са два.

---

## 4. План за Admin Dashboard (base44-стил)

### 4.1 Принципи

- **Един вход, един shell.** `/{locale}/admin` с обвивка, аналогична на `WorkspaceShell`, но
  **отделна** от клиентската (admin не е клиентски sidebar).
- **Само четене в MVP.** Никакви мутации без изрично одобрение; всяко действие, което пише,
  получава отделен approval gate.
- **Service-role само на сървъра.** Никакви service-role ключове в клиентски компонент.
- **Всяко четене на чужди данни → `audit_events` ред** (`admin.view_*`), както вече е установено.
- **404, не 403** за не-админ.
- **Без нови зависимости и без нови таблици в MVP.**

### 4.2 Структура на файловете (план)

```
app/[locale]/admin/
  layout.tsx              # NEW — admin shell (sidebar + header), getAdmin() gate
  page.tsx                # NEW — Overview (KPI карти)
  users/page.tsx          # ИМА — списък (обвива се от новия layout)
  users/[id]/page.tsx     # ИМА — journey
  forum/page.tsx          # ИМА — модерация
  editor/page.tsx         # ИМА — Puck редактор
  logs/page.tsx           # NEW — audit_events + product_events
  agents/page.tsx         # NEW — agent_runs / agent_steps
  security/page.tsx       # NEW — consents, MFA, сесии
  data/page.tsx           # P2
  analytics/page.tsx      # P2
  integrations/page.tsx   # P2
components/admin/
  admin-shell.tsx         # NEW — sidebar + header (base44 анатомия)
  admin-nav.ts / lib/admin/nav.ts  # NEW — source of truth за admin навигацията
  kpi-card.tsx            # NEW — карта с KPI (заглавие, стойност, подпис, тон)
  overview-view.tsx       # NEW
  logs-view.tsx           # NEW
  agents-view.tsx         # NEW
lib/admin/
  access.ts               # ИМА — getAdmin()
  nav.ts                  # NEW — групи и дестинации (workspace/finance/ops/system)
  overview.ts             # NEW — loader: KPI от всички източници (service-role)
  logs.ts                 # NEW — loader: audit_events + product_events
  agents.ts               # NEW — loader: agent_runs агрегати
  security.ts             # NEW — loader: consents/MFA
```

### 4.3 „Петте докосвания" за admin маршрут (различно от публична страница)

За публична страница `AGENTS.md` изисква 5 докосвания. За **admin** страница те са други:

1. **Собствен route файл** под `app/[locale]/admin/...` (не минава през catch-all `pages` map).
2. **`proxy.ts:11-22`** — добави `/admin` (и всеки нов подпът) в `localizedStaticPaths`, иначе
   маршрутът 404-ва преди да се рендира. *Това е най-честият пропуск.*
3. **Auth** — `/admin` **вече е** в `lib/supabase/auth-routing.ts:20` `protectedPrefixes`, така че
   неавтентикиран посетител се праща към login автоматично. Не пипай този списък.
4. **`lib/admin/nav.ts`** — добави дестинацията (икона + етикет bg/de) — това е admin навигацията,
   **не** `lib/navigation/horizon-nav.ts` (клиентската).
5. **`lib/kintex-navigation.ts:23`** — `/admin` **вече е** в `isKintexWorkspacePath`, така че
   клиентската обвивка (sidebar) се показва. Ако admin-ът получава собствена обвивка, реши дали да
   остане там или да мине през собствен `isAdminPath`, за да не наследи клиентския sidebar.

Плюс: `robots: noindex` на всяка admin страница (има го вече в `/admin/users`).

### 4.4 Данни за Overview (всичко вече съществува)

| KPI | Източник | Бележка |
| --- | --- | --- |
| Общо потребители | `auth.admin.listUsers` | service-role |
| Нови за 30 дни | `auth.admin.listUsers` + `created_at` | вече се ползва в `journey.ts` |
| Потребители със случай | `cases` distinct `owner_id` | service-role, counts only |
| Случаи по статус | `cases.horizon_status` | counts only |
| Чакащи одобрения | `summarizeRuns().byStatus.awaiting_approval` | съществува API |
| Agent runs по статус | `summarizeRuns()` | counts only, никога съдържание |
| Грешки (30 дни) | `product_events` where `event='client_error'` | вече се чете |
| Съгласия | `user_consents` | grant/deny по purpose |
| Приходи | affiliate таблици | P3, изисква легална проверка |

### 4.5 Фазиране

| Фаза | Обхват | Файлове | Риск |
| --- | --- | --- | --- |
| **A1** | `/admin` индекс + `admin/layout.tsx` + `lib/admin/nav.ts` + `kpi-card` | нови, `proxy.ts` | нисък |
| **A2** | Overview с 6–8 KPI (service-role, counts only) | `lib/admin/overview.ts`, `overview-view.tsx` | среден (service-role) |
| **A3** | Logs (`audit_events` + `product_events`) с филтри | `lib/admin/logs.ts`, `logs-view.tsx` | среден |
| **A4** | Agents (`agent_runs`/`agent_steps` таблица) | `lib/admin/agents.ts`, `agents-view.tsx` | нисък |
| **A5** | Security (consents, MFA, сесии) | `lib/admin/security.ts`, `security-view.tsx` | среден |
| **B1–B3** | Data, Analytics, Integrations | P2 файлове | среден |
| **C1–C3** | Marketing, Settings, MCP | P3 файлове | висок (легално/тайни) |

### 4.6 Тестове и проверки

- Unit тестове за всеки loader с `testing/fake-supabase.ts` модела (вече съществува в
  `lib/horizon/agent-runs/testing/`).
- Тест, че `getAdmin()===null` → `notFound()` за всяка admin страница.
- Тест, че нито един admin компонент не импортира service-role на клиента.
- Тест, че `/admin` е в `localizedStaticPaths` и в `protectedPrefixes` (пази срещу 404-пропуска).
- i18n: новите низове в `lib/admin/…` (не в `components/`), `node scripts/i18n-check.mjs`.

---

## 5. Рискове и твърди граници

1. **RLS не дава cross-user достъп.** Всяко глобално четене е service-role. Ако service-role
   ключът липсва (както в локалната среда), екранът трябва да казва „Supabase is not configured",
   не да показва празно — точно както `journey.ts` вече прави.
2. **`audit_events` SELECT RLS е по `actor_id`.** Admin вижда чужди редове само през service-role.
3. **Никога съдържание.** Agent runs, документи и факти се показват като **референции и бройки**,
   не като текст (`contract.ts`: „owns no case, document, fact, draft or approval data").
4. **Легални текстове не се пипат.** Никакви твърдения за спестявания/одобрения в admin UI.
5. **Тайни никога в UI.** Settings екранът показва само дали дадена променлива е зададена, не
   стойността.
6. **Един writer на модул.** Admin конзолата не бива да пише по клиентските повърхности.

---

## 6. Решения, които собственикът трябва да вземе

1. **Дали admin dashboard-ът чете глобално (service-role) или само собствената сметка?**
   Глобалният изглед изисква service-role на сървъра и е основната причина да е „admin".
2. **Кой е admin?** Остава ли email allow-list от env (`ADMIN_EMAILS`), или се въвежда DB роля?
   DB роля = нова таблица + RLS + миграция = изрично одобрение.
3. **Кои секции влизат в MVP?** Предложение: A1–A5 (Overview, Logs, Agents, Security).
4. **Дали admin-ът получава собствена обвивка** (отделен sidebar) или ползва клиентската.
5. **Дали Marketing/Affiliate влиза** — изисква легална проверка на показваното.

---

## 7. Следваща стъпка

Най-малкият демонстрируем резултат: **A1 — `/admin` индекс + admin shell + `lib/admin/nav.ts`**,
без нови данни. Той не пипа schema, RLS или env и може да се направи и прегледа сам. След него
A2 (Overview) показва реална стойност от вече съществуващите източници.
