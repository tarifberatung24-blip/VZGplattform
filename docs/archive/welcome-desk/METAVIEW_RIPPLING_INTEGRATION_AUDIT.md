> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# HORIZON EU-Workforce Welcome Desk — Metaview / Rippling integration audit

**Дата на одита:** 2026-12-06  
**Repository:** tarifberatung24-blip/VZGplattform  
**Одитирана база:** main @ 4a8757b4e89617db38e813ff8620626eeb4488cb  
**Обхват:** EU-Workforce Welcome Desk, свързаните Supabase модели, API, Manager UI, Agent Runs Engine и приложимите продуктови модели на Metaview и Rippling.

## 0. Как да се чете този документ

Всеки извод е маркиран по произход:

- **Потвърдено в код** — проверен файл или migration в GitHub main на посочения commit.
- **Потвърдено в документация** — твърдение от репозиториен handoff/spec; не е доказателство за runtime.
- **Потвърдено от доставчик** — функция, описана в официален публичен сайт на Metaview или Rippling.
- **Предложение** — възможно интеграционно решение, което още не е реализирано.
- **Непотвърдено за production** — кодът/migration е в repository, но production DB или secrets не са проверени.
- **Нуждае се от тест** — code review сигнал, който не бива да се нарича доказан exploit преди контролирана проверка.

Това е архитектурен и кодов одит. Няма достъп до production PostgreSQL, няма изпълнение на production SQL, няма прочетени secrets и няма промени по production.

## 1. Резюме

HORIZON вече има работеща основа за агенционен Workforce Onboarding процес:

- организация и членство чрез canonical Organizations;
- Hiring Pipeline с кандидати и етапи;
- отделно HORIZON case за всеки работник при прехвърляне към onboarding;
- шестстъпков checklist;
- case-bound worker invitation token;
- document upload в съществуващата HORIZON document система;
- Live Ops съобщения и Supabase Realtime;
- отделен Agent Runs Engine с event outbox и ограничен dispatcher.

Но текущият код **не** съдържа интеграция с Metaview или Rippling. Не открих свързан Metaview/Rippling API adapter, ATS sync, CV review pipeline, interview transcript модел или Rippling connector. Техните модели могат да се използват като ориентир, но не трябва да се представят като налични интеграции.

Основният архитектурен извод е: **Metaview моделът трябва да надгради Hiring, а Rippling моделът трябва да подобри управлението на съществуващите организационни, case и checklist процеси.** Не трябва да се създава втори паралелен onboarding/tenant engine.

## 2. Реалната архитектура в HORIZON main

### 2.1 Текущ поток

~~~text
organizations
  └── organization_members
        ├── owner / admin: Hiring + case operations
        ├── member: case operations / Live Ops
        └── worker: не е agency staff; отделен token-based worker flow

Manager UI — StandortPanel
  ├── Overview
  ├── People
  ├── Hiring
  └── Live Ops

Hiring API
  └── welcome_desk_hiring_candidates
        ├── candidate fields + stage
        └── onboarding_case_id
                 │
                 │ когато кандидатът стане onboarding
                 ▼
Checklist API
  └── public.cases (canonical case spine)
        ├── organization_id
        ├── horizon_module = unterlagen_erklaeren
        ├── title prefix = "Welcome Desk ·"
        ├── welcome_desk_checklist_items
        ├── extracted_facts (invite hash / consent marker)
        ├── source_documents + source-documents Storage
        └── welcome_desk_site_messages
               └── Supabase Realtime → Live Ops
~~~

**Потвърдено в код:** един работник се представя чрез един Welcome Desk case; checklist е отделна таблица, свързана с case_id. Case остава canonical записът за owner и organization scope.

### 2.2 Основни файлове и техните отговорности

| Област | Файл / обект | Реална отговорност |
| --- | --- | --- |
| Manager shell | components/welcome-desk/standort-panel.tsx | Зареждане на случаи, кандидати, invite paths, checklist и Live Ops състояние |
| Hiring UI | components/welcome-desk/manager/hiring.tsx | Етапи и действие за прехвърляне към onboarding |
| Manager contracts | components/welcome-desk/manager/types.ts | Candidate, SiteCase, LiveWorker, LiveMessage типове |
| Hiring API | app/api/horizon/welcome-desk/hiring/route.ts | GET/POST/PATCH за кандидатския pipeline |
| Checklist API | app/api/horizon/welcome-desk/checklist/route.ts | Създаване на worker case, GET/PATCH checklist |
| Invite API | app/api/horizon/welcome-desk/invite/route.ts | Издаване/подновяване на case-bound token |
| Invite access | lib/welcome-desk/invite-upload.ts | Проверка на token, worker view и upload |
| Invite rules | lib/welcome-desk/pilot.ts | Token hash, TTL, език, Art. 9 consent marker и scope guard |
| Tenant access | lib/welcome-desk/access.ts | Role → действие; case authorization логика |
| Server authorization | lib/welcome-desk/server-access.ts | Извличане на organization_members и проверка на case |
| Checklist model | lib/welcome-desk/checklist.ts | Шест стъпки, документни ключове и статуси |
| Case builder | lib/welcome-desk/employer-case.ts | Създава canonical HORIZON case input и началния checklist |
| Messages API | app/api/horizon/welcome-desk/messages/route.ts | Worker token / manager session message flow |
| Translation | lib/welcome-desk/translation.ts | Превод между WorkerLanguage стойностите |
| Storage contract | supabase/migrations/20261114140000_welcome_desk_checklist.sql and source_documents migrations | Checklist persistence; document records are case-bound |
| Tenant migration | supabase/migrations/20261205100000_welcome_desk_organization_access.sql | Candidate organization_id, case/org match, RLS policy extensions |
| Manager spec | docs/horizon-manager-ui-spec.md | UI/API contract; има drift спрямо кода, описан в §5 |

### 2.3 Candidate data model — потвърдено в код

Таблица: public.welcome_desk_hiring_candidates.

Потвърдени полета:
- id
- owner_id
- organization_id
- name
- role
- site
- language — bg / ro / de
- contact
- stage — new / screening / offer / hired / onboarding
- onboarding_case_id
- created_at / updated_at

Няма открито поле или свързана таблица за:
- CV / resume file;
- структурирани квалификации и employment history;
- ICP / job criteria;
- AI evaluation и rationale;
- interview notes или transcript;
- candidate consent / retention record за интервю;
- normalized Employee profile;
- Assignment или Workplace record.

Това означава, че текущият Hiring Pipeline е **базов кандидатски регистър със статуси**, а не Metaview-подобен AI recruiting system или пълен HRIS.

### 2.4 Tenant и role модел — потвърдено в код

Canonical tenant източникът е public.organizations плюс public.organization_members. Case tenant връзката е public.cases.organization_id. Hiring candidate има organization_id след migration 20261205100000_welcome_desk_organization_access.sql.

Текущият код разделя правата така:

| Роля | Case / checklist / Live Ops | Hiring |
| --- | --- | --- |
| owner | Да | Да |
| admin | Да | Да |
| member (HR Operator) | Да | Не |
| worker | Не като staff role | Не |

Проверки:
- lib/welcome-desk/access.ts: isWelcomeDeskStaffRole и mayPerformWelcomeDeskAction.
- app/api/horizon/welcome-desk/hiring/route.ts: Hiring изисква owner/admin.
- migration 20261205100000_welcome_desk_organization_access.sql: Hiring RLS за owner/admin, case/checklist/message достъп за agency staff чрез canonical case.
- supabase/tests/rls/welcome_desk_organization_access.sql: тестови сценарии за HR Operator, HR Manager и worker.

**Архитектурно правило:** не създавайте второ поле agency_id/tenant_id за същия обект. Използвайте organizations и organization_members; за child таблиците проверявайте tenant през canonical case.

## 3. Какво е налично, свързано и липсва

| Интеграционна точка | Състояние в main | Как е свързана | Какво липсва / къде се прекъсва |
| --- | --- | --- | --- |
| Agency / tenant | Свързано | organizations → organization_members → cases.organization_id | Production mapping на старите записи не е потвърден |
| Candidate pipeline | Свързано | Hiring UI → Hiring API → welcome_desk_hiring_candidates | Няма CV, интервю, AI review или evidence record |
| Candidate → onboarding | Частично свързано | UI създава case/checklist, после PATCH свързва candidate.onboarding_case_id | Две отделни заявки; не са една атомарна операция |
| Worker checklist | Свързано | welcome_desk_checklist_items.case_id → canonical cases | RLS/consent edge cases изискват отделни негативни тестове |
| Worker document upload | Свързано след onboarding | Invite token → invite-upload → source_documents + Storage | Няма candidate document intake преди onboarding |
| Case document processing | Частично свързано | Използва съществуващия HORIZON document intake/OCR contract | Не е доказан автоматичен Candidate → CV → AI Review flow |
| Worker invite | Свързано, с дефект при renewal | Hash в extracted_facts; token е case-bound | Подновяването не обновява created_at, а TTL се проверява по created_at |
| Live Ops | Свързано | welcome_desk_site_messages + API + Realtime | Няма доказано истинско auto language detection |
| Metaview | Не е интегрирано | Няма adapter/API sync, candidate review или interview pipeline | Нужен е собствен candidate file/evidence contract преди AI |
| Rippling | Не е интегрирано | Няма Rippling connector/API sync | Използвайте принципите за workflow/permissions, не предполагайте директна интеграция |
| HORIZON Agent Runs | Наличен отделен engine; не е свързан към WD pipeline | agent_runs, agent_steps, agent_run_events, dispatcher и GitHub scheduled workflow | Няма Welcome Desk candidate event types, candidate references или producer в текущия WD flow |
| Employee / Assignment domain | Не е намерен в проверения Workforce schema/type corpus | People UI работи със SiteCase/cases | Не добавяйте обекти без отделно потвърден бизнес модел |

## 4. Metaview — проверени възможности и HORIZON връзка

### 4.1 Какво Metaview описва официално

- Application Review изгражда Ideal Candidate Profile (ICP) от job description и допълнителен контекст, след което сравнява кандидатури с тези критерии. Оценката включва обяснение; Metaview изрично казва, че хората вземат решението и системата не отхвърля автоматично.
- За Application Review страницата посочва текущи ATS конектори: Ashby, Gem, Greenhouse, Lever, Pinpoint, SmartRecruiters, Teamtailor и Workable.
- Общата Metaview integrations страница включва повече ATS продукти, сред тях HR4YOU, Compleet и Zvoove Recruit. Това **не означава**, че всички функции, включително Application Review, поддържат всички тези ATS системи.
- Отделната HR4YOU integration page описва автоматично интервю capture и синхронизиране на AI notes към HR4YOU.
- Interview Notes поддържа запис/транскрипция/структурирани бележки през заявените видеоплатформи и календарен flow.
- Reports работи с данните от интервюта, бележки и scorecards; има персонализирани AI колони и отчети.

Официални източници:
- https://www.metaview.ai/application-review
- https://www.metaview.ai/interview-notes
- https://www.metaview.ai/reports
- https://www.metaview.ai/integrations
- https://www.metaview.ai/integrations/hr4you

### 4.2 Приложение към HORIZON — предложена връзка

~~~text
Existing Hiring Candidate
   → candidate CV / source file (NEW — not present)
   → extraction with evidence references (reuse HORIZON document primitives only after contract review)
   → role-specific criteria / ICP (NEW)
   → AI candidate review draft (NEW; no automatic status transition)
   → HR human review and correction
   → manager changes existing candidate stage
   → existing case + checklist flow on hiring decision
~~~

**Неизпълнена предпоставка:** candidate няма case преди прехвърляне към onboarding, а source_documents е case-bound. Поради това CV не може безопасно да се включи в настоящия worker upload flow без промяна на data contract. Не променяйте source_documents.case_id на nullable и не създавайте автоматичен case само за да заобиколите този проблем, преди да се одобри моделът за кандидатски документи.

**Препоръчана функционална граница за първата AI версия:**
- извличане на потвърдими факти от CV;
- показване на източник/страница/откъс за всяко съществено поле;
- съпоставяне с критерии, одобрени от HR;
- показване на липсваща информация и несъответствия;
- AI output остава draft;
- само HR потребителят променя Candidate stage.

Не използвайте AI за автоматично reject/advance, ranking без обяснение или автоматично създаване на трудово/assignment решение. EU AI Act Annex III, точка 4(a), включва AI за recruitment/selection, анализ/филтриране на кандидатури и оценяване на кандидати. Класификацията и задълженията трябва да бъдат проверени за конкретното intended purpose преди пускане. Официален текст: https://eur-lex.europa.eu/eli/reg/2024/1689/2026-07-27/eng/pdf

### 4.3 Интервю бележки

Текущата welcome_desk_site_messages таблица е предназначена за manager ↔ worker комуникация на обект и съдържа status_tag (on_site / issue / done). **Не я използвайте за интервю transcript или interview notes.** Това са различни цели, различни retention изисквания и различен достъп.

Ако Interview Notes се реализира, трябва отделен кандидатски артефакт с:
- candidate link;
- job/role context;
- consent/notice state;
- source/transcript provenance;
- retention/deletion policy;
- автор и HR reviewer;
- версия на модела и шаблона;
- human review status.

Audio/video recording не е предпоставка за MVP и не трябва да се добавя без отделно изрично решение за consent, retention, subprocessors и data residency.

## 5. Rippling — проверени модели и HORIZON връзка

### 5.1 Какво Rippling описва официално

- HRIS поддържа централизирани employee records и синхронизирани промени в данните.
- HRIS включва onboarding, document management, audit trails, employee self-service, permission profiles и reporting.
- Automation triggers включват обектни промени, събития, дата/дата спрямо start date, schedule, manual trigger и inbound webhook.
- Workflow steps включват notifications, email/SMS, task assignment, public API calls, conditional branches, record updates и функции.
- Правата за данни ограничават кои полета и действия са достъпни; системата използва permission classifications за чувствителни employee data.

Официални източници:
- https://www.rippling.com/products/hr/hris
- https://www.rippling.com/platform/automations
- https://developer.rippling.com/documentation/rippling-platform/developer/workflows/triggers
- https://developer.rippling.com/documentation/rippling-platform/developer/workflows/steps
- https://www.rippling.com/platform/permissions
- https://developer.rippling.com/documentation/rippling-platform/data-model/permissions

### 5.2 Какво вече има HORIZON

HORIZON има част от основата за подобен operating model:
- tenant и membership: organizations / organization_members;
- canonical worker workflow record: cases;
- checklist state: welcome_desk_checklist_items;
- document references: source_documents;
- worker interaction: welcome_desk_site_messages;
- operational view: Manager Overview, People, Hiring, Live Ops;
- bounded background orchestration: Agent Runs Engine.

**Разликата:** HORIZON няма потвърден централен Employee HRIS record и няма payroll/assignment engine в проверения Welcome Desk модел. ManagerPeople показва case-based workers; не е доказан normalized Employee model. Не преобразувайте UI името “People” в твърдение, че вече има HRIS master profile.

### 5.3 Правилната връзка

Rippling pattern-ът може да бъде приложен върху вече наличните HORIZON събития:

~~~text
Trigger
  → validate tenant + role
  → verify current state / required evidence
  → create idempotent event
  → bounded Agent Run or deterministic workflow step
  → notification / task / human approval
  → audit evidence
~~~

Не въвеждайте отделен workflow engine. Проверете първо възможността да се използва HORIZON Agent Runs Engine, описан в §7. Всяко ново действие трябва да има owner scope, idempotency key, retry/dead-letter поведение и ясна човешка approval граница.

## 6. Потвърдени прекъсвания и интеграционни дефекти

### 6.1 P0 — Invite renewal не обновява срока

**Потвърдено в код:**
- app/api/horizon/welcome-desk/invite/route.ts обновява value (новия token hash) на съществуващия extracted_facts ред.
- lib/welcome-desk/invite-upload.ts чете created_at от този ред.
- lib/welcome-desk/pilot.ts проверява TTL чрез isInviteExpired(created_at).

При повторно издаване на токен старият created_at остава. Ако е по-стар от TTL, новият token може веднага да бъде възприет като изтекъл. Това е конкретна логическа грешка, потвърдена от четирите свързани code paths.

**Допълнителен UI проблем:** invitePaths е локално React state. Ако друг manager поднови token, първият browser може да продължи да използва кеширания стар path, който вече е инвалиден от новия hash.

**Необходимо преди нов AI/ATS flow:**
- коригиране на issuance timestamp при renewal или отделен issued_at/expiry contract;
- тест: изтекъл стар token → reissue → нов token е валиден за пълния TTL;
- тест: стар token е невалиден след успешен reissue;
- UI да получава актуалния invite path от server state, а не да приема стар local cache за валиден;
- concurrency test за две едновременни подновявания.

### 6.2 P0 — Candidate → onboarding е две отделни заявки

**Потвърдено в код:** components/welcome-desk/standort-panel.tsx изпълнява последователно:
1. POST /api/horizon/welcome-desk/checklist — създава case, checklist и invite hash;
2. PATCH /api/horizon/welcome-desk/hiring — задава stage=onboarding и onboarding_case_id.

Тези две операции не са една транзакция. Ако първата успее, а втората се провали или клиентът се затвори, case остава създаден, но candidate може да остане несвързан. UI кешира onboardingCases в паметта на текущата сесия; това не е durable recovery механизъм.

**Препоръка:** направете server-side idempotent transition command за candidate → onboarding. Той трябва да проверява организацията, да създава или възстановява същото onboarding case, да записва връзката към candidate и да връща текущия invite path. Повторно изпълнение не трябва да създава второ дело. Преди migration/код промяна дефинирайте transaction boundary и repair behavior.

### 6.3 P0 — Production tenant mapping не е потвърден

PR #251 — https://github.com/tarifberatung24-blip/VZGplattform/pull/251 — е open към момента на одита. PR описва read-only tenant mapping audit и изрично заявява, че SQL не е изпълняван върху production и няма production PostgreSQL достъп. Публикуваното “24 rows” е очакване/контекст за проверка, а не измерен production резултат.

**Следствие:** наличието на migration в main не доказва, че тя е приложена към production. Не приемайте, че candidate.organization_id, RLS policy или старите записи са в същото състояние като repository. Изпълнете schema preflight и read-only audit по вече съществуващия PR #251 процес; всеки mapping ред остава NEEDS_MANUAL_DECISION до изрично потвърждение.

### 6.4 P1 — RLS / security findings от PR #251 изискват контролирани тестове

PR #251 изброява шест review findings, свързани с PR #250:
1. API използва organization_id и връща 503, ако колоната не е налична в DB.
2. Invite renewal timestamp.
3. Стар invite URL може да остане в cache на друг manager.
4. Checklist update policy може да позволи преместване на ред между cases при потребител с членство в повече от една организация.
5. Art. 9 consent guard е приложен в API, но не е очевидно наложен на директен RLS/database update.
6. Site-message policy трябва да се тества за допустимите sender_role/status_tag стойности.

Това са **review findings за проверка**, не доказани production exploit-и. Не ги затваряйте с текстова промяна или само API тест. Нужни са:
- disposable DB с migrations;
- две организации и потребител, който членува и в двете;
- owner/admin/member/worker роли;
- директни SQL опити за cross-case update;
- директен update на Krankenkasse без consent marker;
- manager insert със sender_role/status_tag комбинации;
- потвърждение, че RLS и API дават еднаква authorization граница.

В migration 20261205100000_welcome_desk_organization_access.sql организационният checklist update policy проверява, че новият case е видим за потребителя, но отделният Art. 9 consent guard е реализиран в API PATCH path. Не приемайте API guard за заместител на RLS guard при директен DB достъп.

### 6.5 P1 — Language auto-detection е описано, но не е реализирано в текущия message contract

Има несъответствие между docs/horizon-manager-ui-spec.md и текущия код:
- UI type допуска optional detected_lang;
- старата spec версия твърди, че езикът се открива автоматично за всяко ISO 639-1;
- welcome_desk_site_messages migration съхранява original_lang с ограничение bg/ro/de и няма detected_lang колона;
- MESSAGES_SELECT в messages API не включва detected_lang;
- lib/welcome-desk/translation.ts използва WorkerLanguage (bg/ro/de) за source/target;
- POST route определя worker language от checklist/case, а не от реален auto-detection резултат.

**Заключение:** Live Ops има превод, но не е доказано автоматично разпознаване на произволен език. Не използвайте detected_lang като налична runtime възможност.

### 6.6 P1 — Candidate CV intake е структурно блокиран от настоящия case model

Candidate записът не е свързан с case, докато не се премести към onboarding. В същото време HORIZON source_documents е case-bound. Няма открита candidate_documents таблица или candidate file storage contract.

Това е реална липсваща връзка между Metaview-style candidate review и текущия модел. Не закачайте CV към чужд/произволен case, не използвайте site message таблицата и не променяйте source_documents.case_id без преработен data contract.

**Нужно решение:** отделен candidate document/evidence model, който запазва organization_id и candidate_id, owner/provenance, storage reference, file hash, processing state и retention. След това — отделен и тестван handoff към existing HORIZON document extraction. Това е proposal, не налична схема.

### 6.7 P1 — Agent Runs не е свързан с Candidate lifecycle

Agent Runs Engine е наличен в:
- app/api/horizon/agent-runs;
- app/api/horizon/agent-runs/events;
- app/api/horizon/agent-runs/dispatch;
- lib/horizon/agent-runs;
- migration 20261107000000_horizon_agent_runs_engine.sql;
- .github/workflows/horizon-agent-runs.yml.

Но текущият event contract допуска само:
- SERVICE_REQUEST_CREATED
- DOCUMENT_READY
- CASE_UPDATED
- DEADLINE_APPROACHING
- USER_APPROVAL_GRANTED
- USER_APPROVAL_REJECTED

RUN_REFERENCE_KINDS включва case, document, fact, draft, service_request и assistant_message; няма candidate reference. В текущия Welcome Desk flow не е намерен producer, който изпраща Hiring Candidate events към Agent Runs.

Следователно engine може да бъде използван като основа, но не е готов plug-in за Metaview candidate evaluation. Само добавяне на event enum не е достатъчно: нужни са producer, schema CHECK, validation, reference type, dispatch mapping/operation, approval path, idempotency и тестове.

## 7. HORIZON Agent Runs — какво може и какво не може да се използва

**Потвърдено в код:** engine има durable run/event records, owner-scoped repository, bounded dispatcher, retry/dead-letter механизъм и scheduled GitHub Actions workflow. Workflow е конфигуриран да изпълнява dispatcher на всеки 15 минути; dispatcher е bounded и не е unbounded loop. Коментарът в workflow описва, че queued work се изпълнява след human approval.

**Не е потвърдено:** че Welcome Desk Hiring, checklist или Live Ops вече създават Agent Runs events.

Предложена връзка:
- Candidate review → run с candidate reference и CV evidence references;
- AI изготвя draft review, не променя Candidate stage;
- run преминава през съществуващата approval boundary;
- HR потребителят потвърждава или отхвърля предложението;
- само одобрено действие може да промени stage или да създаде onboarding handoff.

Не използвайте Agent Runs за автоматичен отказ, автоматична трудова селекция или действие към външен ATS без одобрение. Не изпращайте raw CV text, transcript, document bytes или prompt в event payload: engine contract изисква references и bounded primitive payload, не document storage.

## 8. Препоръчана интеграционна последователност

Това е технически ред за работа; не е твърдение, че следващите функции вече съществуват.

| Ред | Работа | Използва наличното | Ново, което трябва да се проектира | Gate |
| --- | --- | --- | --- | --- |
| 0 | Fix invite renewal + cache invalidation | invite API, extracted_facts, token validator | issued_at/expiry semantics и concurrency-safe rotate | Unit + integration tests |
| 0 | Make candidate → onboarding idempotent | Hiring API, checklist API, cases, candidate FK | server transition command / transaction recovery | Failure injection + duplicate retry tests |
| 0 | Close tenant/RLS findings | org membership, RLS migrations, PR #251 audit | SQL guard/tests ако се потвърдят | Disposable DB tests + manual mapping review |
| 1 | Correct current API/UI docs | current Hiring API, manager types, messages schema | no schema unless mismatch is confirmed | Contract tests |
| 1 | Candidate document intake | candidate table + Supabase Storage primitives | candidate file/evidence contract | Owner-approved data model + RLS |
| 2 | AI Candidate Intelligence | existing AI provider routing, document extraction, Agent Runs | criteria/version/evidence/review artifact and candidate references | Human-review E2E; no automatic stage changes |
| 3 | Rippling-style workflow events | Agent Runs outbox/dispatcher, org role access | candidate/checklist domain event contract and actions | Idempotency, approval, retry, dead-letter tests |
| 4 | Interview Notes | existing candidate record and future evidence model | separate interview session/notes/consent/retention model | Consent + retention review |
| 5 | External ATS adapters | HORIZON Hiring API | per-vendor adapter contracts and authentication | Vendor API documentation + sandbox credentials |

**Не стартирайте Payroll, AÜG/Equal Pay decision engine, assignment scheduling или нов Employee master object като част от тази интеграция.** Текущата задача е Metaview-style candidate intelligence и Rippling-style controlled workflow/onboarding. Тези по-големи домейни изискват отделни бизнес и правни изисквания.

## 9. Acceptance criteria за бъдещите implementation PR-и

### A. Tenant и permissions
- owner/admin могат да управляват Hiring само в своите организации;
- member може да управлява позволените case/checklist/Live Ops действия, но няма Hiring access;
- worker token не дава agency dashboard или cross-case access;
- потребител, членуващ в две организации, не може да мести checklist/message/candidate данни между тях;
- DB direct write и API дават еднаква граница.

### B. Invite и onboarding handoff
- повторно издаване на invite създава нов валиден TTL;
- старият invite се отказва след rotation;
- две едновременни onboarding заявки не създават два cases;
- частичен failure може да се възстанови без ръчно триене на данни;
- candidate остава свързан към точно един canonical onboarding case.

### C. Candidate document / AI review
- файлът е собственост на правилната organization и candidate;
- file hash, source reference и extraction status са записани;
- AI полетата показват evidence reference или изрично “not found”;
- AI review не променя самостоятелно candidate stage;
- HR correction/approval се съхранява отделно от raw AI result;
- липсващи или непроверени данни не се преобразуват в твърдения.

### D. Agent Runs
- повторно получен event не създава второ действие;
- event/run е owner scoped;
- payload не съдържа CV text, transcript, OCR content или секрети;
- retry/dead-letter и trace са видими;
- unapproved run не извършва външен side effect;
- human approval е проверен server-side.

### E. Language / Live Ops
- текущият contract изрично поддържа само bg/ro/de докато истинско language detection не бъде имплементирано;
- не се приема optional TS property за доказателство, че DB/API го връща;
- worker message и manager reply са тествани за всяка поддържана комбинация.

## 10. Източници и проверени пътища

### HORIZON repository
- README.md — продуктови граници и текущи AI/automation възможности.
- AGENTS.md — правила за разработка, approvals, security и shipping.
- docs/horizon-manager-ui-spec.md — UI/API handoff; трябва да се съгласува с current code.
- components/welcome-desk/standort-panel.tsx
- components/welcome-desk/manager/types.ts
- components/welcome-desk/manager/hiring.tsx
- app/api/horizon/welcome-desk/hiring/route.ts
- app/api/horizon/welcome-desk/checklist/route.ts
- app/api/horizon/welcome-desk/invite/route.ts
- app/api/horizon/welcome-desk/messages/route.ts
- lib/welcome-desk/access.ts
- lib/welcome-desk/server-access.ts
- lib/welcome-desk/pilot.ts
- lib/welcome-desk/invite-upload.ts
- lib/welcome-desk/translation.ts
- lib/welcome-desk/checklist.ts
- lib/welcome-desk/employer-case.ts
- lib/office/supabase/database.ts
- supabase/migrations/20261204114500_welcome_desk_hiring_candidates.sql
- supabase/migrations/20261114140000_welcome_desk_checklist.sql
- supabase/migrations/20261204121500_welcome_desk_site_messages.sql
- supabase/migrations/20261205100000_welcome_desk_organization_access.sql
- supabase/tests/rls/welcome_desk_organization_access.sql
- app/api/horizon/agent-runs/events/route.ts
- app/api/horizon/agent-runs/dispatch/route.ts
- lib/horizon/agent-runs/contract.ts
- lib/horizon/agent-runs/repository.ts
- lib/horizon/agent-runs/dispatcher.ts
- supabase/migrations/20261107000000_horizon_agent_runs_engine.sql
- .github/workflows/horizon-agent-runs.yml
- PR #251: https://github.com/tarifberatung24-blip/VZGplattform/pull/251

### Vendor / legal primary sources
- Metaview Application Review: https://www.metaview.ai/application-review
- Metaview Interview Notes: https://www.metaview.ai/interview-notes
- Metaview Reports: https://www.metaview.ai/reports
- Metaview Integrations: https://www.metaview.ai/integrations
- Metaview HR4YOU integration: https://www.metaview.ai/integrations/hr4you
- Rippling HRIS: https://www.rippling.com/products/hr/hris
- Rippling Automations: https://www.rippling.com/platform/automations
- Rippling trigger docs: https://developer.rippling.com/documentation/rippling-platform/developer/workflows/triggers
- Rippling workflow step docs: https://developer.rippling.com/documentation/rippling-platform/developer/workflows/steps
- Rippling permissions: https://www.rippling.com/platform/permissions
- EU AI Act consolidated text / Annex III: https://eur-lex.europa.eu/eli/reg/2024/1689/2026-07-27/eng/pdf
- GDPR consolidated text: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/

## 11. Одитни ограничения

1. Production Supabase schema, RLS и реалният tenant mapping не са проверени от този одит.
2. Наличието на migration в GitHub не доказва, че тя е приложена в production.
3. Не са използвани клиентски данни, файлове, CV-та, съобщения или secrets.
4. Не са изпълнявани миграции, SQL записи, deployment или production промени.
5. Не са добавяни цени, абонаменти, финансови прогнози или обещания за резултат.
6. Няма твърдение, че Metaview или Rippling API е достъпен за HORIZON; публичните продуктови страници доказват продуктови възможности, не API права или договорен достъп.

**Този документ е source-of-truth за архитектурния handoff в клона.** При разминаване между него, старата Manager UI spec и действителния код агентът трябва да провери текущия код и migration, да отбележи drift и да не измисля runtime capability.



## Production tenant reconciliation — 2026-12-08

This addendum supersedes only the Production-state assumptions in the historical 2026-12-06 code audit; the original code snapshot and vendor-integration findings remain historical.

A read-only audit was executed against the connected HORIZON Production Supabase project on 2026-12-08. The Production ledger contains 79 repository migrations through `20261207154000_welcome_desk_candidate_documents_guard_fix`.

The tenant catalog currently contains **0 organizations** and **0 organization_members**. The audited Welcome Desk data contains **24 records requiring later review**: 3 unassigned canonical cases, 18 checklist items and 2 site messages inheriting those cases, and 1 candidate with a NULL organization linked to one of the unassigned cases. No membership evidence exists for the case owners.

No tenant assignment is possible or justified today. The records remain unchanged in their current owner/case scope. Do not infer a target organization from text, location, a user account, or a historical branch. Re-run the read-only audit after the actual organization(s) and verified memberships have been created; perform any mapping only through a separate approved data change.

The audit did not read secrets or customer payloads and did not modify database rows, schema, RLS, Storage or infrastructure.
