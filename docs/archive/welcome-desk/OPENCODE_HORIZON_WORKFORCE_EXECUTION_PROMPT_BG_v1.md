> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# OPENCODE — HORIZON EU-Workforce Welcome Desk: изпълнителен prompt

**Цел:** OpenCode да се запознае с реалния код на HORIZON и да изпълни поправките по седемте блокера, след което да реализира безопасните части от плана за Metaview-inspired Candidate Intelligence и Rippling-inspired Workforce Workflows.

**Репозиториум:** `tarifberatung24-blip/VZGplattform`  
**Продукт:** HORIZON by VZG  
**Работна област:** EU-Workforce Welcome Desk  
**Език на докладите:** български  
**Режим:** implementation, tests, focused pull requests; без production промени.

---

## 0. Критична информация преди старта

Към последната проверка на 2026-12-06:

- `main` е на commit `4a8757b4e89617db38e813ff8620626eeb4488cb`.
- Draft PR [#256](https://github.com/tarifberatung24-blip/VZGplattform/pull/256) е отворен и съдържа архитектурния одит и handoff документацията.
- Branch на PR #256: `docs/workforce-metaview-rippling-handoff`.
- Head на PR #256 при проверката: `2ed221c7c22ec2da0619a4b9cfbc247c750fa93a`.
- CI run `47667894638` за PR #256 е приключил успешно.
- PR #256 не е бил merge-нат към `main` при последната проверка.

**Преди работа провери отново GitHub. Не приемай горните SHA/state за актуални, ако репото вече е променено.**

Архитектурният handoff е в PR #256:

1. `docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md`
2. `docs/welcome-desk/OPENCODE_COPILOT_HANDOFF.md`
3. `.github/instructions/welcome-desk-integration.instructions.md`
4. Корекцията към `docs/horizon-manager-ui-spec.md`

Ако PR #256 още не е merge-нат, изтегли неговия head като отделен read-only Git ref и прочети файловете оттам. Не копирай тези файлове в `main` и не merge-вай PR #256 самоволно. Ако PR #256 вече е merge-нат, прочети файловете от актуалния `main`.

---

# 1. Роля и мандат

Работиш като Senior Software Architect, Full-Stack Engineer и Database/Security Engineer за HORIZON.

Твоята задача не е да напишеш нова стратегия. Трябва да:

1. разбереш съществуващата реализация;
2. проследиш всяка връзка през UI → API → domain module → Supabase schema/RLS → background worker;
3. поправиш доказаните дефекти;
4. добавиш тестове, включително отрицателни security тестове;
5. реализираш следващите безопасни функционални стъпки;
6. създадеш отделни, прегледаеми PR-и;
7. оставиш ясни блокери, когато липсва необходим достъп, бизнес решение, vendor API contract или production доказателство.

**Не приключвай след анализа. Изпълнявай задачите до края на обхвата, който може да бъде реализиран и тестван безопасно.** Не симулирай изпълнение и не отбелязвай непроверена функционалност като DONE.

---

# 2. Задължително запознаване с проекта

Прочети първо:

- `AGENTS.md`
- `README.md`
- `docs/CODEBASE-MAP.md`
- `public/code-map/graph.json`
- `docs/HORIZON_BUILD_LEDGER.md` — само релевантните Welcome Desk и Agent Runs секции
- `docs/horizon-manager-ui-spec.md`
- `docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md`
- `docs/welcome-desk/OPENCODE_COPILOT_HANDOFF.md`
- `docs/welcome-desk/tenant-mapping-audit.sql`, ако съществува в текущата версия

След това проследи реалния код, поне в следните пътища:

### Welcome Desk / Hiring

- `components/welcome-desk/standort-panel.tsx`
- `components/welcome-desk/manager/`
- `app/api/horizon/welcome-desk/hiring/route.ts`
- `app/api/horizon/welcome-desk/checklist/route.ts`
- `app/api/horizon/welcome-desk/invite/route.ts`
- `app/api/horizon/welcome-desk/messages/route.ts`
- `lib/welcome-desk/access.ts`
- `lib/welcome-desk/server-access.ts`
- `lib/welcome-desk/pilot.ts`
- `lib/welcome-desk/invite-upload.ts`
- `lib/welcome-desk/checklist.ts`
- `lib/welcome-desk/employer-case.ts`
- `lib/welcome-desk/translation.ts`

### Supabase / Security

- `lib/office/supabase/database.ts`
- всички релевантни `supabase/migrations/*welcome*desk*.sql`
- `supabase/migrations/20261107000000_horizon_agent_runs_engine.sql`
- `supabase/tests/rls/welcome_desk_organization_access.sql`
- останалите Welcome Desk RLS и migration contract tests
- Storage policies за `source-documents` и свързаните upload/download endpoints

### Agent Runs / AI

- `app/api/horizon/agent-runs/`
- `lib/horizon/agent-runs/`
- `lib/horizon/agent/`
- `.github/workflows/horizon-agent-runs.yml`
- съществуващите document extraction/OCR услуги и техните тестове
- AI provider routing и съществуващите human approval граници

Не прави промяна, преди да проследиш всички директни callers/usages на файла или типа, който ще редактираш.

---

# 3. Абсолютни правила за безопасност

## 3.1 Git и работно копие

- Не работи директно в `main`.
- Преди да започнеш провери `git status --short --branch`, текущия commit и remote refs.
- Запази всички pre-existing dirty changes. Не ги изтривай, stash-вай, reset-вай или commit-вай.
- Забранени са `git reset --hard`, `git clean`, force-push, `git add .` и stash на чужда работа.
- Добавяй файлове изрично по име.
- Ако локалното работно копие има чужди неприключени промени, не сменяй branch/worktree, докато не съхраниш безопасно състоянието и не установиш собствеността им.
- Не използвай ZIP export. Работи в Git repository.

## 3.2 Production и secrets

- Не отваряй, не отпечатвай и не копирай `.env*`, API keys, access tokens, customer files, CV-та или реални worker messages.
- Не се свързвай към production Supabase за SELECT, UPDATE, migration или RLS тестове.
- Не изпълнявай production migrations, SQL, Storage policy промени или deployment.
- Можеш да създаваш migration файлове и да ги тестваш в disposable/local Supabase database.
- Ако disposable DB не е налична, напиши тестовете и migration, но маркирай изпълнението им като BLOCKED — не твърди, че са преминали.
- Не променяй Render environment variables, GitHub secrets или production инфраструктура.
- Не merge-вай PR-и в `main`.

## 3.3 Факти и външни интеграции

- Не измисляй DB полета, API endpoints, webhook payloads, vendor permissions или API capabilities.
- Наличие на продуктова функция в публичен сайт не доказва наличие на API или право на достъп.
- Не заявявай Metaview/Rippling интеграция, докато няма реален adapter, проверена документация, тест и валиден sandbox flow.
- Не добавяй цени, абонаменти, MRR, ROI, спестявания или финансови прогнози.
- Разграничавай: `CONFIRMED_IN_CODE`, `CONFIRMED_BY_TEST`, `DOC_ONLY`, `PRODUCTION_UNVERIFIED`, `ASSUMPTION`, `BLOCKED`.

## 3.4 Бизнес и data boundaries

Тези граници са задължителни:

- `organizations` + `organization_members` са canonical tenant model.
- `public.cases` е canonical case spine.
- `cases.organization_id` е canonical organization scope за case.
- `welcome_desk_checklist_items` и `welcome_desk_site_messages` са child records, свързани чрез `case_id` и `owner_id`.
- Не въвеждай втори `agency_id`/`tenant_id` model.
- Не създавай паралелен onboarding engine.
- `ManagerPeople` е case-based operational view; не го описвай като доказан Employee HRIS master table.
- Не използвай `welcome_desk_site_messages` за CV, interview notes, transcripts или документи.
- Не променяй `source_documents.case_id` към nullable само за да закачиш CV към candidate.
- Не отслабвай RLS, Storage policies, owner checks или Art. 9 consent controls.
- Не прави автоматичен candidate reject, автоматично stage advancement или автоматично трудово/assignment решение.
- Всички действия с външен ефект или значимо кадрово решение изискват server-side authorization и explicit human approval.

---

# 4. Работни клонове и PR стратегия

Работи на отделни feature branches и разделяй промените по следния ред. Не събирай целия проект в един недиференциран commit.

### Ако PR #256 още не е merge-нат

Той е документационният parent branch. Използвай неговите файлове като архитектурен контекст, но не променяй или merge-вай PR #256 без преглед.

- Feature branch за WD-01/WD-02: `fix/wd-invite-onboarding-integrity`
- Feature branch за WD-03/WD-04/WD-07: `fix/wd-tenant-rls-language-contract`
- Feature branch за WD-05: `feat/wd-candidate-document-model`
- Feature branch за Metaview Candidate Intelligence: `feat/wd-ai-candidate-review`
- Feature branch за WD-06 / Rippling workflow: `feat/wd-agent-runs-workflows`
- Feature branch за Interview Notes: `feat/wd-interview-notes`
- ATS adapter branch: `feat/wd-ats-adapter` — само ако vendor API contract може да бъде доказан.

Когато PR #256 е неслет, използвай stacked branches/PRs: следващият branch се базира върху последния dependency branch, а PR base се задава към него. Отбележи dependency chain в описанието. След като parent PR бъде merge-нат, премести следващия PR към `main` и повтори всички проверки.

### Ако PR #256 вече е merge-нат

Създай всеки branch от актуалния `origin/main`, като спазваш dependency реда.

### PR изисквания

- Всеки PR е `draft`, докато тестовете и review findings не са приключени.
- В PR description посочи точно кои файлове, таблици, policies и contracts са променени.
- Не merge-вай автоматично.
- Не променяй базата на PR, за да скриеш dependency.
- Ако GitHub CLI/API достъпът не е наличен, остави готов local branch + commit и опиши командата/действието, необходимо за създаване на PR.

---

# 5. Изпълнение на седемте блокера

## WD-01 — Поправка на Invite renewal и TTL

### Потвърден проблем за повторна проверка

Текущият invite API обновява hash в `extracted_facts`, но не обновява отделен issuance timestamp. `openInvite()` чете `created_at`, а `isInviteExpired()` използва тази стойност за TTL. Следователно нов token може да бъде сметнат за изтекъл, ако старият record е създаден преди повече от TTL.

Има и UI риск: `invitePaths` се пази в React state. Друг manager може да поднови token и първият browser да продължи да предлага стария URL.

### Задача

1. Потвърди актуалните code paths и schema на `extracted_facts`.
2. Избери модел, при който issuance timestamp е отделен от immutable creation timestamp. Предпочети отделен ясно дефиниран invite record/issued_at/expiry contract, вместо да променяш семантиката на общ `created_at` без анализ.
3. Осигури атомарна или concurrency-safe token rotation.
4. След успешна rotation старият token трябва да бъде невалиден.
5. Новият token трябва да има пълния TTL от момента на rotation.
6. Клиентът трябва да получава актуалния invite path от server response; старият cache не трябва да се счита за валиден.
7. Не записвай plaintext token в базата — пази hash.
8. Ограниченията на rate limit, case authorization и `Cache-Control: no-store` трябва да останат.

### Задължителни тестове

- token в рамките на TTL е валиден;
- token след TTL е невалиден;
- нов token след renewal на изтекъл invite е валиден;
- стар token след rotation е невалиден;
- две конкурентни rotation заявки не оставят два валидни token-а;
- manager от друга organization не може да подновява invite;
- старият UI cache не може да върне invalid invite без нов server request.

**Приемане:** WD-01 е DONE само след реални unit/integration тестове, не само след промяна на API payload.

## WD-02 — Idempotent Candidate → Onboarding transition

### Потвърден проблем за повторна проверка

UI изпълнява две отделни операции: създава case/checklist/invite, после свързва candidate с `onboarding_case_id`. Частичен отказ може да остави orphan case или candidate без връзка. `onboardingCases` е state в текущия browser и не е трайно recovery решение.

### Задача

1. Проследи `CaseEngineRepository` и правилата за създаване на canonical `cases`.
2. Изгради един server-side transition command, който работи по `candidateId` и проверява organization + role.
3. Повторно изпълнение за вече onboarding candidate трябва да върне съществуващия case, а не да създаде втори.
4. Ако case е създаден, но candidate link не е записан, следващият опит трябва да възстанови връзката по сигурен idempotency key.
5. Използвай DB transaction/RPC или доказан durable saga/recovery pattern. Не разчитай на две независими клиентски заявки и локален React state.
6. Спазвай canonical case builder, checklist initializer, invite mechanism и current case tenant.
7. Забрани cross-organization `candidateId`/`caseId` комбинации.
8. UI да показва ясно `already_onboarded`, `transition_in_progress`, `recovered` или грешка, ако това е нужно за стабилния договор.

### Задължителни тестове

- два еднакви едновременни transition requests създават точно един canonical case;
- повторно изпълнение връща същия case;
- failure след case creation може да бъде възстановен без дублиране;
- failure преди commit не оставя частични checklist/invite записи;
- организацията на candidate и case трябва да съвпада;
- member не получава Hiring permissions, ако текущият role model не му ги дава;
- старите private cases остават owner-scoped.

**Приемане:** един canonical onboarding case на candidate, независимо от retry/повторно натискане.

## WD-03 — Tenant mapping audit и production unknowns

### Задача

1. Прегледай актуалното състояние на PR #251 и файловете в него.
2. Провери schema/migration history от GitHub, но не приемай, че това доказва production schema.
3. Провери наличните read-only audit SQL statements; коригирай ги само ако repository schema contract го изисква.
4. Увери се, че заявките са само `SELECT` и не извеждат имена, контакти, CV, документи, съобщения или други PII.
5. Добави или актуализирай ръководство за ръчно mapping decision и доказателства.
6. Никога не прави автоматично mapping само въз основа на owner, email, membership, site name или employer text.
7. Никога не изпълнявай SQL срещу production от този run.

### Задължително състояние в доклада

- `PRODUCTION_UNVERIFIED`, докато няма отделно одобрен read-only production audit и реално доказателство.
- Ако production audit изисква човек да изпълни SQL в Supabase, подготви точните SELECT инструкции и template, без да симулираш резултат.
- Не използвай очакван брой редове като реален резултат.

**Приемане:** mapping е или доказан с одобрени read-only данни и човешки решения, или честно маркиран като `PRODUCTION_UNVERIFIED`. Без автоматично преместване на данни.

## WD-04 — RLS, Art. 9 и Live Ops write security

### Задача

Провери независимо всички findings от PR #251 в disposable Supabase DB. Findings не са доказани exploit-и, докато тест не ги възпроизведе.

Минимум сценарии:

1. Потребител е `member` в две различни организации; опитва да премести checklist row между case-ове.
2. Същият потребител опитва да промени `case_id`, `owner_id`, `step_key` или друга identity/tenant-bound колона.
3. Директен DB update на `krankenkasse` към `done`/`in_progress` без валиден Art. 9 consent marker.
4. Manager insert на `welcome_desk_site_messages` с `status_tag`, който трябва да се задава само от worker pulse flow.
5. Manager опитва `sender_role = worker`.
6. Worker token може да чете/пише само съответния case и само разрешените worker actions.
7. Owner/admin/member/worker не могат да четат/променят данни на чужда организация.
8. Hiring remains owner/admin only; HR member остава без Hiring access.

### Поправки

- Ако cross-case transfer бъде потвърден, наложи immutable identity/tenant binding на database level, а не само в API.
- Ако Art. 9 bypass бъде потвърден, наложи consent gate и на database write path, със сигурна функция/trigger/policy архитектура. Не разчитай само на API PATCH guard.
- Ако manager може да фалшифицира worker pulse, наложи database constraint/trigger policy, така че manager message да не може да задава worker-only status.
- Използвай минимални grants и `search_path` hardening за функции; не допускай публично изпълнение на privileged function.
- Направи negative tests за всеки поправен случай.

### Ограничение

Не променяй production RLS и не изпълнявай production migration. Създай additive migration и тестове за disposable DB. Ако disposable DB не е налична, остави изпълнението ясно блокирано.

**Приемане:** security finding се маркира `FIXED` само ако първо е възпроизведен и след това negative test показва отказ след patch-а. Иначе е `NOT_REPRODUCED` или `UNVERIFIED`, не `FIXED`.

## WD-05 — Candidate document / evidence model

### Потвърден проблем

Candidate няма canonical document/evidence relation преди onboarding. `source_documents` е case-bound. CV не трябва да се прикрепя към worker case, Live Ops message или произволен HORIZON case.

### Задача

Проектирайте и реализирайте tenant-scoped candidate document contract, отделен от worker case documents.

Минималните задължителни характеристики:

- FK към `welcome_desk_hiring_candidates.id`;
- canonical `organization_id` и ownership/creator semantics;
- private Storage path, без публичен bucket или публични URL;
- `document_id`, MIME, byte size, SHA-256, created/updated timestamps;
- processing state и safe error code;
- source provenance и extraction version;
- retention/deletion lifecycle;
- строг RLS за owner/admin, съобразен с current Hiring role matrix;
- signed URLs само след server-side authorization;
- file validation и size/type limits, reused from existing HORIZON document validation where appropriate.

### Важни ограничения

- Не променяй `source_documents.case_id` към nullable.
- Не въвеждай втори tenant модел.
- Не съхранявай CV text в event payload, audit log или frontend localStorage.
- Не логвай raw PII, CV text или extracted personal data.
- Провери дали `source-documents` bucket policies са case-bound; не ги разширявай автоматично за candidate documents.
- Избери отделен path/bucket, ако съществуващите policies не могат да поддържат изолиран candidate scope.
- Добави delete path, който премахва metadata и Storage object безопасно, с обработка на partial failure.

### Тестове

- owner/admin upload/read/delete само в собствената organization;
- member/worker отказ според текущия role matrix;
- cross-tenant document access отказ;
- invalid MIME/extension/size/hash отказ;
- signed URL не се издава за чужд candidate;
- deletion/retry не оставя публичен или orphan файл;
- migration и RLS работят в disposable DB.

**Приемане:** CV може да бъде качен и прочетен само през candidate-scoped contract, без фиктивен case.

## WD-06 — Candidate lifecycle към Agent Runs / Rippling-inspired workflows

### Потвърден проблем

Agent Runs Engine съществува, но текущите event types и reference kinds не включват candidate lifecycle. Не приемай, че Welcome Desk вече изпраща Candidate events.

### Задача

Преди код промяна проследи целия engine:

- event route и validation;
- `AgentRunRepository`;
- SQL constraints и migration;
- `RUN_REFERENCE_KINDS`;
- planner/registry/executor/assistant runner;
- dispatcher и cron workflow;
- approval/cancel/retry/dead-letter paths;
- owner scope и organization membership authorization.

След това разработи безопасна връзка към Candidate Review и onboarding events.

Минимален workflow pattern:

`Trigger → Tenant/Role Check → Conditions → Idempotent Action → Human Approval (where required) → Audit Evidence`

Candidate events могат да включват само необходимите lifecycle transitions, например candidate review requested/ready и onboarding started. Не добавяй enum стойности, преди да знаеш всички места, които ги консумират.

### Критична security проверка

Agent Runs е owner-scoped. Welcome Desk candidates могат да бъдат видими за различни agency members чрез organization membership, дори когато candidate `owner_id` е друг manager. **Не отслабвай owner RLS, за да позволиш на всички agency members да използват Agent Runs.**

Проектирайте и тествайте explicit organization-aware authorization за candidate reference и всеки dispatcher action. Ако настоящият Agent Runs contract не може да поддържа multi-user tenant ownership безопасно, не го заобикаляй чрез service-role достъп. Остави интеграцията като отделен архитектурен blocker и предложи минималната безопасна промяна.

### Задължителни правила

- event payload съдържа IDs и безопасни scalar metadata, не CV, transcript, OCR text, prompts или tokens;
- idempotency key има стабилна семантика;
- duplicate webhook/event не създава повторен action;
- retries са bounded;
- terminal failures са видими в dead-letter;
- human approval е проверен server-side;
- AI Candidate Review не променя Candidate stage самостоятелно;
- `candidate` reference се валидира спрямо organization, role и current state;
- workflow няма външен side effect преди approval.

### Тестове

- event idempotency;
- unauthorized candidate reference;
- cross-tenant candidate ID;
- member/admin/owner role matrix;
- unapproved run не извършва action;
- retry/dead-letter behavior;
- duplicate event не дублира case/document/review;
- dispatcher не може да заобикаля tenant boundary.

**Приемане:** Agent Runs е свързан само ако кандидатските reference-и и role/tenant проверки са доказани с тестове. Иначе интеграцията остава `BLOCKED_SECURITY_DESIGN`, без weakening.

## WD-07 — Live Ops language contract и документационен drift

### Потвърден проблем

Старата UI spec/types описват произволен `detected_lang`, но current DB/API contract поддържа езиковите стойности `bg | ro | de`; текущият translator получава известния worker language и не реализира arbitrary ISO language auto-detection.

### Задача

За този repair използвай най-безопасното решение: синхронизирай API, types, UI и документацията с реално поддържания contract `bg | ro | de`. Не добавяй нов езиков detection модел без изрично отделно изискване.

- Премахни неизползвани/подвеждащи `detected_lang` свойства, ако не се консумират от реален код.
- Обнови API response types.
- Обнови Manager UI spec и scoped instructions.
- Провери всички BG/DE/RO преводни пътища и fallback behavior.
- Увери се, че failure на translation provider връща оригиналния текст според съществуващия договор и не блокира съобщенията.
- Добави тестове за source/target language и fallback.

**Приемане:** документация, DB, API, types и tests описват едно и също реално поведение. Няма твърдение за auto-detection, докато не бъде имплементирано и доказано.

---

# 6. План за изпълнение след седемте блокера

## STEP 1 — Stabilize Hiring → Onboarding

Трябва да бъдат завършени WD-01, WD-02, WD-03, WD-04 и WD-07.

Провери допълнително:

- candidate create/update permissions;
- duplicate candidate transitions;
- организацията на case спрямо candidate;
- token lifecycle и worker access;
- checklist status progression;
- document permissions;
- Live Ops role-specific message behavior.

Не продължавай към CV processing с реални agency data, ако tenant/RLS блокерите не са затворени с тестове.

## STEP 2 — Candidate Document Intake

Изпълни WD-05. Създай кандидатски document intake, използвайки само валидираните HORIZON file-processing primitives.

Извличането трябва да пази:

- source document reference;
- page/source evidence;
- extraction version;
- confidence/quality indicator, ако съществува реална implementation contract;
- unknown/missing values като unknown, не като AI guesses.

Не повтаряй цялата HORIZON document platform и не създавай паралелен OCR pipeline без доказана нужда.

## STEP 3 — Metaview-inspired AI Candidate Intelligence

Реализирай AI помощ за HR служителя, не автоматично кадрово решение.

Функции:

1. CV/PDF extraction от WD-05 candidate document.
2. Извличане на проверими полета: професионален опит, квалификации, сертификати, езици и други реално налични полета.
3. За всяко поле — source document reference и page/fragment evidence, когато extraction engine го предоставя.
4. Job requirements/criteria са отделен HR-maintained, versioned record; не ги измисляй от candidate profile.
5. AI review показва `supported`, `not_found`, `conflicting` или `requires_human_review`.
6. Обяснява съпоставянето между evidence и конкретния критерий.
7. HR може да коригира полета и да отбележи резултата като reviewed.
8. Съхранявай model/prompt version и human reviewer metadata.
9. AI резултатът остава draft до HR action.
10. Нито една AI операция не променя автоматично `candidate.stage` и не отхвърля кандидат.

Не използвай непрозрачен автоматичен score/rank, който да се тълкува като кадрово решение. Преди реално recruitment decision use case добави отделна AI Act/GDPR classification и human-oversight/legal review. Този engineering task не е правно одобрение.

Добави UI към съществуващия Hiring Pipeline, без да разрушаваш текущите candidate stage transitions и без да правиш Manager shell redesign извън scope.

## STEP 4 — Rippling-inspired Workforce Workflow Layer

Използвай HORIZON Agent Runs, само ако WD-06 докаже безопасна tenant-aware интеграция.

Не създавай втори workflow engine.

Минималните workflow capabilities:

- triggers от реални HORIZON lifecycle events;
- explicit conditions и role/tenant checks;
- idempotent task creation;
- owner/assignee;
- due date/reminder само ако има изискване и реален scheduler contract;
- human approval;
- audit trace;
- retry/dead-letter visibility;
- failure recovery без дублиране.

Не започвай payroll, direct-debit, external contract submission, AÜG/Equal Pay decision engine или assignment scheduling като част от тази задача.

## STEP 5 — Interview Notes

Създай отделен interview notes model, само след като CV document model и role/consent boundaries са стабилни.

Първата версия трябва да приема HR-entered structured notes или user-provided text. Запис на аудио/видео, автоматична транскрипция или календарно заснемане не се добавят без отделен одобрен consent, retention, deletion, processor и access contract.

Interview notes не се записват в `welcome_desk_site_messages`.

Минимум:

- candidate/job relation;
- author/reviewer;
- created/updated timestamps;
- versioning;
- access controls;
- consent/notice state, когато е приложимо;
- retention/deletion lifecycle;
- audit trail;
- отделяне на HR observations от AI-generated summary.

## STEP 6 — ATS integrations

Проучи официалните developer docs и auth model за всеки ATS, преди да напишеш adapter.

Metaview общата integrations страница изброява HR4YOU, Compleet и Zvoove Recruit, но това **не доказва**, че HORIZON има достъп до техните API, нито че Metaview Application Review поддържа всички общи ATS интеграции.

За всеки vendor провери:

- дали има публична и актуална API документация;
- OAuth/API key/auth requirements;
- scopes и permissions;
- sandbox/test tenant;
- rate limits;
- webhook signature/retry semantics;
- stable external ID mapping;
- privacy/data processing и retention;
- конкретните полета, които могат да се синхронизират.

Ако липсва API documentation, sandbox или credentials, **не създавай фалшив adapter или mock, който изглежда свързан**. Маркирай vendor като `BLOCKED_VENDOR_ACCESS` и посочи точния липсващ prerequisite.

Можеш да изградиш общ вътрешен adapter contract, но само с реални полета и contract tests. Не допускай vendor-specific полета да проникват в canonical HORIZON domain model.

---

# 7. Задължителна матрица на ролите и достъпа

Всички API, RLS, Storage policies и UI действия трябва да спазват текущия ролеви модел. Провери реалния код преди да приемеш таблицата като окончателна.

| Роля | Hiring | Candidate documents | Worker Case / Checklist | Live Ops | Worker invitation |
|---|---|---|---|---|---|
| owner | Разрешено в своята organization | Само своята organization | Разрешено според policy | Разрешено според policy | Управлява case invite |
| admin | Разрешено в своята organization | Само своята organization | Разрешено според policy | Разрешено според policy | Управлява case invite |
| member | Няма Hiring достъп по текущия модел | Няма достъп, освен ако отделно не бъде одобрено | Разрешени case операции | Разрешени manager операции | Само според текущата case authorization |
| worker | Няма agency dashboard/Hiring достъп | Няма | Само ограничен token-based case flow | Само собственото invite-bound общуване | Няма право да издава invite |

Не променяй ролите по подразбиране само за да минат тестовете. Ако продуктът се нуждае от нов permission, документирай отделен design decision и добави тестове за него.

---

# 8. Технически изисквания за всяка миграция и промяна на API

- Additive migration; без destructive drop/rename на съществуващи данни.
- FK и tenant-bound checks трябва да са explicit.
- Indexes за реалните lookup/query patterns.
- RLS включена и тествана за всички нови таблици.
- Storage policy трябва да съответства на metadata RLS; не разчитай само на скрит URL.
- Server-side validation на всички IDs и transitions.
- Rate limits за upload/AI/worker token endpoints.
- Idempotency при retryable commands.
- Stable safe error codes; не изпращай SQL/provider errors към клиента.
- No raw PII in application logs, Agent Runs payloads или analytics events.
- Всички migration/DB contract тестове да се изпълняват в disposable DB.
- При липсваща migration в production runtime трябва да има graceful behavior, без невалидно предположение, че schema вече е обновена.
- Синхронизирай `lib/office/supabase/database.ts` и всички generated/manual database types, които реално ползва кодът.

За Next.js 16 прочети relevant installed documentation от `node_modules/next/dist/docs/` преди промяна на route/cache/server APIs, според `AGENTS.md`.

---

# 9. Тестова стратегия и quality gates

Първо прочети `package.json` и използвай реалните scripts на проекта. Не измисляй package commands.

За всяка стъпка:

1. Unit tests за domain logic.
2. API tests за authorization, validation, idempotency и errors.
3. DB migration contract tests.
4. Disposable DB RLS tests за direct SQL access.
5. Storage tests за upload/download/delete, ако е налична test инфраструктура.
6. E2E tests за кандидатския и worker flow, ако съществува работещ test setup.

Преди PR:

- `pnpm exec tsc --noEmit`
- `pnpm lint`
- `pnpm test`
- `pnpm check-arch`
- `pnpm i18n:verify` при промяна на copy/i18n
- `pnpm harness`, ако е подходящо според реалните scripts и ресурсите на средата

Не инсталирай зависимости и не променяй lockfile без доказана нужда. Не стартирай безкрайни или неограничени тестови цикли. Ако команда се провали, диагностицирай веднъж, приложи очевидна корекция и опитай повторно; след това документирай blocker-а.

Винаги записвай точния резултат:

- `PASS` + точна команда и брой тестове;
- `FAIL` + точна грешка;
- `NOT_RUN` + причина;
- `BLOCKED` + липсващ prerequisite.

---

# 10. Документация, която трябва да се актуализира

След всяка завършена стъпка обнови само документите, които реално са засегнати:

- `docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md` — current state, fixed/remaining breakpoints;
- `docs/welcome-desk/OPENCODE_COPILOT_HANDOFF.md` — реален PR order и remaining blockers;
- `docs/horizon-manager-ui-spec.md` — точни API/UI contracts;
- `docs/HORIZON_BUILD_LEDGER.md` — само verified implementation state;
- `docs/PROJECT-STATUS.md` — проверен статус и exact checks;
- migration/runbook docs, ако има нова schema или production apply instruction.

Не отбелязвай `DONE` въз основа на code review само. DONE изисква изпълнени acceptance tests.

---

# 11. Финален резултат, който трябва да предадеш

Когато приключиш достъпния за изпълнение обхват, върни доклад на български със следния формат.

## A. Статус на седемте блокера

| ID | Статус | Файлове/миграции | Тестове | Оставащ риск |
|---|---|---|---|---|
| WD-01 Invite TTL | FIXED / BLOCKED | ... | ... | ... |
| WD-02 Candidate → Onboarding | FIXED / BLOCKED | ... | ... | ... |
| WD-03 Tenant mapping | VERIFIED / PRODUCTION_UNVERIFIED | ... | ... | ... |
| WD-04 RLS / Art. 9 / Live Ops | FIXED / NOT_REPRODUCED / BLOCKED | ... | ... | ... |
| WD-05 Candidate documents | IMPLEMENTED / BLOCKED | ... | ... | ... |
| WD-06 Agent Runs integration | IMPLEMENTED / BLOCKED_SECURITY_DESIGN | ... | ... | ... |
| WD-07 Language contract | FIXED / BLOCKED | ... | ... | ... |

## B. Статус на плана

| Етап | Статус | Реализирано | Какво остава |
|---|---|---|---|
| Stabilize Hiring | ... | ... | ... |
| Candidate Document Intake | ... | ... | ... |
| AI Candidate Intelligence | ... | ... | ... |
| Agent Runs / Workflows | ... | ... | ... |
| Interview Notes | ... | ... | ... |
| ATS adapters | ... | ... | ... |

## C. Git / PR

Посочи всеки branch, commit SHA, PR URL, base branch, dependency и дали е Draft/Open. Не казвай, че PR е merge-нат, ако не е.

## D. Data / production

Посочи:

- migration files created;
- disposable DB tests actually run;
- production migrations `NOT APPLIED`;
- production schema `VERIFIED` или `PRODUCTION_UNVERIFIED`;
- environment variables/credentials, които не са конфигурирани;
- нито едно production действие не трябва да се подразбира.

## E. Quality checks

Точните команди, PASS/FAIL/NOT_RUN и резултатите.

## F. Следващо действие

Посочи едно конкретно следващо действие, което блокира най-голямата останала зависимост.

---

# 12. Стартова команда към OpenCode

Изпълни задачата като цялостна инженерна работа. Започни с repository reconnaissance и baseline проверки. След това изпълни WD-01 → WD-07 в dependency реда, като не блокираш независимите задачи заради липсващ production достъп. Продължи с Candidate Document Intake → AI Candidate Intelligence → Agent Runs workflows → Interview Notes → ATS adapter assessment.

Не спирай след като напишеш план. Не задавай общи въпроси. Когато липсва конкретно доказателство или достъп, приключи само съответния етап като `BLOCKED`, посочи точно какво липсва и продължи с останалите независими задачи.

**Главен критерий за успех:** HORIZON трябва да получи доказано работещи, tenant-safe и idempotent интеграции върху съществуващите модели. Нито една функция не трябва да бъде описвана като свързана, ако кодът, DB contract и тестовете не го доказват. `main` и production остават непокътнати до отделно одобрение.