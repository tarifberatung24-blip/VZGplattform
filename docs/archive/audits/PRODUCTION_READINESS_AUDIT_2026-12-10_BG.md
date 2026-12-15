> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# HORIZON — Production Readiness / Runtime Review
**Дата:** 10.12.2026  
**Репозиториум:** `tarifberatung24-blip/VZGplattform`  
**Проверена среда:** Render Production, Frankfurt  
**Production URL:** https://vzgplattform.onrender.com  
**Проверка:** read-only GitHub source review + Render deploy/events/logs review  
**Статус:** **PARTIAL — deployment е live, но production user journeys не са потвърдени.**

---

## 1. Executive verdict

HORIZON вече има реално внедрени Admin Overview, Welcome Desk employer entry и пакет от локализирани правни страници. Това не е само код в GitHub: Render отчита последния deploy като `live` върху commit `763b21f846c1c04dd83d18d22d3f1610f63ee93d`.

**Но не маркирам MVP като готов за пазарен старт.** Нямаме потвърден production HTTP smoke test или успешен end-to-end тест с реален потребител за регистрация → създаване на организация → покана на служител → Welcome Desk. Правните страници са изрично draft и съдържат placeholders за попълване/правен преглед.

Най-важният оперативен проблем е Render Free планът: услугата се изключва след 15 минути без входящ трафик и следващото отваряне предизвиква cold start. Това е неподходящо поведение за платен B2B SaaS пилот.

## 2. Проверени факти

### 2.1 GitHub → Render deployment

| Проверка | Потвърден резултат |
|---|---|
| GitHub default branch | `main` |
| Repository visibility | Public |
| Render service | `Horizon` |
| Region | Frankfurt |
| Render plan | **Free** |
| Auto deploy | Enabled, trigger: commit |
| Service suspended | No, при последната проверка |
| Latest deployment | **live** |
| Production commit | `763b21f846c1c04dd83d18d22d3f1610f63ee93d` |
| Deploy ID | `dep-dccrr0ss728c73a0v5n0` |
| Build/deploy finished | 09.12.2026, 20:47:11 UTC (21:47:11 Europe/Sofia) |
| Deploy event | `buildStatus=succeeded`, `deployStatus=succeeded` |

Последният production commit е свързан с **PR #290 — H5 Legal Pages**. Предходните deploy-и са маркирани `deactivated`, което е нормално следващ deploy поведение, а не само по себе си грешка.

Източници:
- [PR #290 — Legal Pages](https://github.com/tarifberatung24-blip/VZGplattform/pull/290)
- [Render Production service](https://dashboard.render.com/web/srv-dairaalg1s2s738fe8qg)
- [Production commit](https://github.com/tarifberatung24-blip/VZGplattform/commit/763b21f846c1c04dd83d18d22d3f1610f63ee93d)

### 2.2 Admin Dashboard

Проверен source:
- `app/[locale]/admin/page.tsx`
- `app/[locale]/admin/layout.tsx`
- `lib/admin/overview.ts`
- `components/admin/overview-view.tsx`
- `app/[locale]/admin/agents/page.tsx`
- `app/[locale]/admin/logs/page.tsx`

Потвърдено в кода:
- `/bg/admin` и `/de/admin` имат overview entry.
- Достъпът се проверява server-side чрез `getAdmin()`; неоторизираните заявки получават `notFound()`.
- KPI източниците са users, cases, agent_runs, product_events и user_consents.
- Неуспешен източник се показва като unavailable, а не като измислена нула.
- Overview има отделни страници за Agents и Logs.
- Admin shell е отделен от customer/employer shell.

PR история:
- **#278** Admin Dashboard Increment 1 — merged.
- **#289** поправя production crash в Admin Overview, причинен от невалидна комбинация на Intl.DateTimeFormat опции; добавя error boundary и fallback. PR описва, че преди поправката `/de/admin` е давал “This page couldn't load”.

**Не е потвърдено:** реално зареждане на Admin Overview с оторизирана production admin сесия, KPI стойности от live DB, или достъпът с неоторизиран акаунт. Source code review не замества този тест.

### 2.3 Welcome Desk

Проверен source:
- `app/[locale]/welcome-desk/standort/page.tsx`
- `components/welcome-desk/create-organization-panel.tsx`
- `components/welcome-desk/standort-panel.tsx`

Потвърдено в кода:
- Неавтентикиран потребител се пренасочва към локализирания login.
- Потребител с валидно членство в организация може да стигне до Standort dashboard.
- Влязъл потребител без членство вижда `CreateOrganizationPanel` и може да започне създаване на организация през съществуващия flow.
- Потребител с несъвместима роля не получава автоматично достъп до manager dashboard.

**Не е потвърдено:** production signup → create organization → owner membership → Standort dashboard → invite staff → worker join → worker/manager messaging. Това е основният E2E сценарий преди пилот.

### 2.4 Правни страници (H5)

PR #290 е merged и съдържанието е в live Render commit:
- `/de/impressum`, `/bg/impressum`
- `/de/datenschutz`, `/bg/datenschutz`
- `/de/avv`, `/bg/avv`
- `/de/subprocessors`, `/bg/subprocessors`

PR #290 отчита локален production-server тест: всичките 8 маршрута са върнали HTTP 200. Това е полезна build acceptance проверка, но не е независимо потвърждение на текущия production HTTP от този преглед.

**Критично:** PR #290 изрично посочва, че страниците са draft и съдържат `[BITTE AUSFÜLLEN]` placeholders. `lib/legal-profile.ts` чете бизнес идентичността и контактите от Render environment variables (`LEGAL_BUSINESS_NAME`, `LEGAL_FORM`, `LEGAL_REPRESENTATIVE`, `LEGAL_STREET`, `LEGAL_POSTAL_CODE`, `LEGAL_CITY`, `LEGAL_COUNTRY`, `LEGAL_EMAIL` и други). Този преглед не е чел стойностите на Render env и не твърди, че те са попълнени.

**Извод:** страниците са внедрени технически, но не трябва да се представят като юридически финализирани, преди всички placeholders да бъдат попълнени и съдържанието да бъде прегледано за германския B2B use case.

## 3. Render runtime / availability finding

Render service metadata потвърждава **Free compute plan**. В app logs има няколко цикъла, при които Next.js стартира успешно (`Ready`), след което процесът приключва приблизително 15 минути по-късно. Последният видим цикъл:
- start: 10.12.2026, 14:37:39 UTC;
- Next.js Ready: 14:37:46 UTC;
- `ELIFECYCLE Command failed`: 14:52:56 UTC.

Интервалът е приблизително 15 минути. Това съвпада с официалното поведение на Render Free Web Services: spin down след 15 минути без входящ трафик; следващата заявка стартира услугата отново, обичайно с около една минута изчакване. Затова тези логове **по-скоро показват Free-tier idle spin-down, а не доказан application crash**. Не открих `server_failed` event в разгледаната event история.

Официални източници:
- [Render Free instance limitations](https://render.com/docs/free)
- [Render: Do apps sleep or have cold starts?](https://render.com/articles/do-render-apps-sleep-or-have-cold-starts)

**Бизнес ефект:** първият посетител след период на неактивност може да чака cold start. Това влошава първото впечатление и не е подходящо за реален B2B onboarding.

## 4. Какво не успях да потвърдя в този преглед

Тези проверки са оставени изрично като NOT VERIFIED, а не като PASS:
1. Директни HTTP status проверки на production routes от текущата среда — DNS resolution към `vzgplattform.onrender.com` не беше достъпна от изпълнителната среда; Browser connector не предостави свързана сесия.
2. Визуални screenshots на desktop/mobile — не са заснети; следователно това не е визуален UX/accessibility sign-off.
3. Admin login и KPI данни с реален admin акаунт.
4. Welcome Desk пълен E2E flow с реален нов потребител и worker.
5. Production Supabase migration ledger и състоянието на миграциите — не е правена заявка към production DB.
6. Реалните стойности на правните Render environment variables и финалната юридическа коректност.
7. Няма потвърдени production регистрации или реални активни потребители в този преглед.

## 5. Приоритетен списък за затваряне на MVP

| Приоритет | Действие | Критерий за PASS |
|---|---|---|
| P0 | Премахване на Free-tier cold start за production | Render service на always-on paid compute; след deploy service остава активен |
| P0 | Production smoke test на 8 legal routes + health endpoint | Всички очаквани маршрути връщат правилен HTTP статус и съдържание |
| P0 | Попълване на Impressum / Datenschutz / AVV / Subprocessors | Няма `[BITTE AUSFÜLLEN]`; legal profile е пълен; правен преглед е приключен |
| P0 | Admin production login test | Allow-listed admin вижда overview; non-admin не вижда admin данни |
| P0 | Welcome Desk first-user E2E | Signup → create organization → owner dashboard → invite → worker join работи |
| P1 | Worker/manager communication E2E | Съобщенията се изпращат и получават от двете роли |
| P1 | Read-only migration ledger check | Всички необходими миграции са отчетени; без промяна на DB в рамките на този audit |

### Единствената препоръчана последователност

1. Премини Render **самия Horizon service** от Free към най-малкия always-on paid compute. Render публикува paid web services от $7/month; провери точната цена в service Compute екрана преди потвърждение.
2. Изпълни production HTTP smoke test за health + всички 8 legal routes.
3. Попълни и финализирай legal content; не пускай продажби към германски B2B клиенти с placeholders.
4. Изпълни един контролиран Admin test и един нов Welcome Desk employer/worker E2E test.
5. Запиши резултатите и отвори само дефектите, които реално се възпроизвеждат.

Не създавай нова архитектура, нови таблици или нови dashboard-и, преди тези проверки да са приключили.

## 6. PR статус — контекст за следващия агент

- #278 — merged: Admin Overview Increment 1.
- #289 — merged: Admin Overview runtime crash fix.
- #290 — merged: H5 Legal Pages; този commit е в production.
- #277 — остава open; **не го използвай като заместител на този audit или като основание да се повтаря вече внедрена работа**.
- #248 — остава open; не е анализиран като част от този production review.

## 7. Инструкция за GrokBot

Първо прочети този файл:
`docs/audits/PRODUCTION_READINESS_AUDIT_2026-12-10_BG.md`

След това:
- провери само посочените NOT VERIFIED точки;
- не повтаряй вече merged промените от #278/#289/#290;
- не третирай Render Free idle spin-down като доказан application bug;
- не променяй production DB, migrations, secrets или Render plan без изрично разрешение от собственика;
- върни отчет с конкретни HTTP статуси, screenshot evidence, E2E резултати и точни файлове, които действително трябва да се променят.

---

**Финален статус:** кодът е деплойнaт; готовността за реален германски B2B пазарен старт остава **PARTIAL**, докато не бъдат затворени runtime/E2E проверките, legal placeholders и always-on hosting.
