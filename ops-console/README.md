# HORIZON Ops Console

Локална, само за собственика, **read-only** управленска конзола. Едно място, през което
минава състоянието на всеки процес в платформата: GitHub (`tarifberatung24-blip/Horizon-Platform`, `main`, CI, PR, security), Supabase
(проект, auth, присъствие), optional Render service history (legacy connector, not production hosting) и живият Fly production health endpoint — плюс
**Security Radar**, който агрегира аларми за пробиви, brute-force, ботове и прекъснати процеси.

Не е част от продукта. Не се вгражда в Next.js приложението и не се деплойва. Пуска се на
лаптопа на собственика срещу `main`.

## Защо е отделна

Управленският изглед трябва да вижда данни отвъд обхвата на един собственик (всички потребители,
всички CI run-ове, цялата deploy история). Продуктът е строго owner-scoped по RLS и няма DB роля
„admin" — единственият enforced admin е email allow-list от environment. Затова тази конзола е
отделен процес, който чете през API-тата на доставчиците (GitHub, Supabase Management и optional Render history), плюс read-only health probe към Fly production, а
не през продуктовата база. Тя не може да пише никъде — виж „Гаранция за read-only" по-долу.

## Стартиране

```bash
# 1. Стартирай конзолата (порт 12001 по подразбиране)
node ops-console/src/cli.mjs serve

# 2. Отвори http://127.0.0.1:12001
```

Други команди:

```bash
node ops-console/src/cli.mjs radar              # радарът като текст в терминала
node ops-console/src/cli.mjs snapshot out.json  # запиши един snapshot във файл
node ops-console/src/cli.mjs check              # exit 1, ако има критична аларма (за cron)
node --test ops-console/test/*.test.mjs         # тестовете
```

`check` е куката за локален cron или git hook — превръща конзолата в watchdog без работещ сървър.

## Конфигурация

Всичко се чете от environment. Липсващ ключ е нормално състояние: съответният панел казва
„неконфигуриран", вместо да счупи опресняването.

| Променлива | За какво | Задължителна |
| --- | --- | --- |
| `GITHUB_TOKEN` / `GITHUB_PERSONAL_ACCESS_TOKEN` | repo, CI, PR, security аларми | за GitHub панела |
| `NEXT_PUBLIC_SUPABASE_URL` | адрес на Supabase проекта | за Supabase панела |
| `SUPABASE_SECRET_KEY` | project REST + Auth admin API (работи) | за Supabase панела |
| `SUPABASE_MANAGEMENT_TOKEN` / `SUPABASE_ACCESS_TOKEN` | auth логове (brute-force) — по избор | не |
| `RENDER_API_KEY` | legacy Render service metadata / deploy history | optional; not the production host |
| `RENDER_SERVICE_ID` | legacy Render service whose history is inspected | optional; not the production host |
| `HORIZON_PRODUCTION_URL` | production health (по подразбиране `https://horizon-platform.de`) | не |
| `HORIZON_REPO` | GitHub repo under observation; set explicitly to `tarifberatung24-blip/Horizon-Platform` (the current code fallback is still the legacy `VZGplattform` name) | recommended |
| `HORIZON_BASE_BRANCH` | базов клон (по подразбиране `main`) | не |
| `OPS_CONSOLE_PORT` / `OPS_CONSOLE_HOST` | адрес на конзолата (по подразбиране `127.0.0.1:12001`) | не |

Най-лесно: сложи ключовете в **`ops-console/.env.local`** (gitignore-нат). `src/env.mjs` го чете при
стартиране и **никога не презаписва** стойност, която вече е в средата.

**Два Supabase пътя.** Project REST + Auth admin API със secret key работи и дава присъствие и
броячи. Management API (personal access token) е нужен само за auth логовете, където се виждат
brute-force опитите. Ако Management токенът липсва или е отказан, радарът казва „логът недостъпен"
вместо да покаже празно. В тази среда Management токенът връща 401; проектният път работи.

**Стойностите никога не се показват и не се записват.** Панелът Settings показва само дали даден
ключ е зададен. Всеки snapshot минава през `redact.mjs` на едно място преди да бъде изпратен или
записан.

## Какво показва

| Панел | Съдържание |
| --- | --- |
| **Overview** | Общ статус, онлайн сега, CI на `main`, достъпност на production, последен deploy, активни аларми. |
| **Security Radar** | Всички аларми, ранкирани по тежест; brute-force детекция; GitHub security (Dependabot, code scanning, secret scanning). |
| **Presence** | Кой е логнат сега (≤15 мин) и кой е активен за 24ч. Имейлите са маскирани по подразбиране. |
| **GitHub** | Репозиторий, `main`, CI workflow-и, pull requests, security аларми. |
| **Supabase** | Проект, здраве на услугите, auth активност (влизания, излизания, refresh, MFA). |
| **Legacy Render** | Optional metadata/history for a previously configured Render service; it is not the HORIZON production deployment. |
| **Platform** | Живият `/api/health`: ревизия, capabilities, интеграции, латентност. |
| **Settings** | Кои ключове са налични; недостъпни и неконфигурирани източници. |

## Security Radar — какво следи

Радарът не измисля сигнали. Той чете findings, които колекторите извличат от реални данни:

- **Brute-force / credential stuffing** — много auth събития за един актор (IP/user) в кратък
  прозорец, от Supabase auth логовете.
- **CI/deploy прекъсвания** — неуспешен workflow на `main` or Fly `fly-deploy`; any Render event is informational legacy-service history, not a production deploy result.
- **Production недостъпен** — health endpoint не отговаря.
- **Изоставане** — deployed ревизия ≠ `main`.
- **Security аларми** — отворени Dependabot / code scanning / secret scanning.

Всяка аларма е с тежест (`critical` > `warning` > `unknown` > `ok`), маркира се `NEW` веднъж, и
изчезва, когато източникът се оправи. **Недостъпен източник се показва, не се скрива** — радарът
никога не твърди покритие, което не е имал.

## Гаранция за read-only

Read-only е **структурно**, не обещание — същият модел като `scripts/steward`. Render is only an optional provider-data source; Fly at `https://horizon-platform.de` is production:

1. **Allowlist на хостове.** Конзолата може да достигне само `api.github.com`, `github.com`,
   `api.supabase.com`, optional `api.render.com` for the legacy history panel (plus the Fly production URL host, added at runtime from configuration). Проверява се преди всяка заявка.
2. **Само GET/HEAD.** `opsFetch` е единственият изходящ път и не издава write заявка.
3. **Тест, не инструкция.** `test/guard.test.mjs` сканира сорс кода за `POST`/`PUT`/`PATCH`/`DELETE`,
   за забранени импорти (`child_process`, `nodemailer`, DB клиенти) и за забранения списък с
   действия. Добавянето на write път „временно" чупи теста.

## Лични данни

Присъствието се показва **без лични данни освен предварително потвърдени**. По подразбиране
имейлите са маскирани (`pe•••@domain`). Пълният имейл се показва само ако `PRESENCE_SHOWS_EMAIL`
в `src/collectors/supabase.mjs` е `true` — което е решение на собственика. Никога не се чете
съдържание: нито документ, нито съобщение, нито тяло на случай. Само метаданни и бройки.
