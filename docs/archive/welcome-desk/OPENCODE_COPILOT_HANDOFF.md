> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# OpenCode + GitHub Copilot — EU Workforce integration handoff

Този документ задава задължителния ред и ограничения за следващите агенти, които ще интегрират Metaview/Rippling-inspired функции в HORIZON.

## 1. Задължително начало

Преди редакция агентът прочита:

1. Root AGENTS.md.
2. docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md.
3. docs/horizon-manager-ui-spec.md.
4. Самите implementation файлове, съответстващи на конкретната задача.
5. Релевантните migrations и RLS tests.

Не приемайте този handoff за доказателство, че функция е имплементирана. Матрицата в audit документа маркира къде има код, къде има само документация и къде production остава непроверен.

## 2. Системни граници, които не се нарушават

- Canonical tenant е organizations + organization_members.
- Canonical case record е public.cases; organization scope е cases.organization_id.
- Checklist, worker documents и site messages се свързват през case_id и owner_id.
- Не въвеждайте нов agency_id/tenant_id слой.
- Не създавайте втори onboarding engine.
- Не използвайте welcome_desk_site_messages за CV, interview notes или transcripts.
- Не третирайте ManagerPeople като Employee master table.
- Не добавяйте Payroll/Assignment/AÜG автоматизация в рамките на този интеграционен пакет.
- Не приемайте, че CV може да се запише в source_documents преди candidate да има case; настоящият source_documents договор е case-bound.
- Не приемайте, че detected_lang се открива автоматично; текущият message contract използва bg/ro/de.
- Не приемайте, че Agent Runs вече получава Welcome Desk candidate events.
- Не добавяйте директен Metaview/Rippling connector без vendor API документация, допустим authentication flow и доказан sandbox.
- AI candidate review е draft с доказателства и човешки преглед; не мести stage и не reject-ва кандидат автоматично.

## 3. Блокери, които трябва да се адресират преди нови функции

### BLOCKER WD-01 — Invite renewal TTL
invite API обновява hash, но не обновява created_at; token validator ползва created_at за 30-day TTL. Коригирайте issuance timestamp и добавете тестове за rotate/expiry/concurrency.

### BLOCKER WD-02 — Candidate → onboarding atomicity
UI създава case/checklist с една заявка, след това PATCH candidate с друга. Направете server-side idempotent transition и recovery; не допускайте orphan/double cases.

### WD-03 — Production tenant reconciliation

**BLOCKED — NO TARGET ORGANIZATION (read-only audit completed 2026-12-08).**

The Production migration ledger is current through `20261207154000`. The live tenant catalog has **0 rows in `organizations` and 0 rows in `organization_members`**. The verified audit found **24 records** for later review: 3 unassigned canonical cases, 18 linked checklist items, 2 linked site messages and 1 candidate whose `organization_id` is NULL and whose onboarding case is one of the unassigned cases.

There is no valid target organization and no membership evidence. Do not infer a tenant from company/site text, location or the owner account. Do not auto-create organizations or update records. All records remain in their current owner/case scope. The executable read-only audit is `docs/welcome-desk/tenant-mapping-audit.sql`; aggregate results are in `docs/welcome-desk/TENANT-MAPPING-AUDIT-RESULTS-2026-12-08.md`. Row-level Production UUIDs are intentionally not committed to Git.

The next gate is to establish the actual business organization(s), verify membership/roles, rerun the audit and obtain an explicit decision for every parent case and candidate before a separate backed-up data operation. Checklist and messages inherit scope through their canonical case.

### BLOCKER WD-04 — RLS/Art. 9/message write tests
Review findings от PR #251 не са доказани exploit-и. Изпълнете ги в disposable DB с две организации и multi-organization member преди промяна на policy. Не смятайте API guard за достатъчна DB/RLS защита.

### BLOCKER WD-05 — Candidate documents
Няма candidate file/evidence contract. Проектирайте го отделно и tenant-scoped преди AI CV evaluation. Не отслабвайте source_documents.case_id.

### BLOCKER WD-06 — Agent Runs event mapping
Сегашният event enum не включва candidate lifecycle; reference enum не включва candidate. Добавяне на event type без producer, dispatcher mapping, idempotency, RLS и tests е непълна интеграция.

### BLOCKER WD-07 — Language spec drift
Обновете Manager UI spec и runtime tests, преди агент да разчита на detected_lang. До тогава реалният договор е bg/ro/de от checklist/case.

## 4. Ред на работа и разделяне на PR-и

Не събирайте всички промени в един голям feature PR. Използвайте отделни PR-и, с един собственик на конкретен модул.

| PR | Обхват | Задължително доказателство |
| --- | --- | --- |
| A | Invite renewal + token cache | expiry, old-token invalidation, race/rotation tests |
| B | Candidate → onboarding idempotency | duplicate submission + injected failure recovery; no duplicate case |
| C | Tenant/RLS/Art. 9/message security | disposable DB SQL tests for each review finding |
| D | Candidate document/evidence model | migration tests, RLS matrix, file validation, owner/tenant isolation |
| E | AI Candidate Review | evidence-linked draft, human review, no automated stage mutation |
| F | Agent Runs ↔ candidate lifecycle | event producer, candidate reference, dispatcher operation, idempotency, approval boundary |
| G | Interview Notes | separate record model, notice/consent, retention/deletion and permission tests |
| H | External ATS adapters | vendor API docs, sandbox test, stable id mapping, webhook/import idempotency |

PR C трябва да приключи преди новият candidate document/AI workflow да обработва истински agency данни. PR D трябва да приключи преди PR E. PR F не е shortcut за PR D.

## 5. Задължителен формат за всеки implementation PR

В PR description агентът да включи:

- **Verified current state:** точните файлове, таблици и API contracts, които са проверени.
- **Integration point:** съществуващият компонент, към който се свързва промяната.
- **Break point:** какво се чупеше преди промяната и как тестът го доказва.
- **Data impact:** нови/променени таблици, FK, indexes, policies, storage path и retention.
- **Tenant/role matrix:** owner/admin/member/worker и cross-tenant negative tests.
- **Idempotency/recovery:** key, retry behavior, duplicate submission и partial failure.
- **Approval boundary:** какво е draft и какво изисква изрично човешко действие.
- **Exact checks run:** команда, резултат и какво не е изпълнено.
- **Production status:** migration prepared/applied/unverified. Никога не смесвайте тези състояния.

## 6. Merge protocol

- Работете в отделен branch от актуален main; не пишете директно в main.
- Не променяйте production DB, environment secrets, RLS или deployment.
- Migration и RLS промени се тестват в disposable DB; production apply остава отделна owner-approved стъпка според AGENTS.md.
- Не merge-вайте PR #251 автоматично като заместител на tenant review. Прочетете текущото му състояние и доказателствата.
- При stale base: синхронизирайте branch-а чрез нормален merge/rebase и повторете проверките; не force-push.
- Merge към main се прави само след CI success, code review и одобрение на всяка DB/security промяна.
- След merge потвърдете Render deployment отделно; Git merge не е доказателство за production migration.

## 7. Стартов prompt за OpenCode / Copilot

~~~text
Прочети AGENTS.md, docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md и
docs/welcome-desk/OPENCODE_COPILOT_HANDOFF.md. Провери актуалния main и релевантните
implementation/migration файлове преди редакция.

Работи само по одобрения PR scope. Запази organizations/organization_members като
canonical tenant и public.cases като canonical case spine. Не измисляй API, полета,
миграции, цени или vendor integration capabilities. Разграничавай потвърден код,
документация, production-непотвърдени миграции и предложения.

Първо адресирай блокерите в секция 3 и приложи acceptance tests. Не реализирай
AI auto-reject, payroll, assignment engine или директна Metaview/Rippling API
интеграция без отделни доказани изисквания. Не променяй main и production.
В края дай точните файлове, тестове, резултати и оставащи блокери.
~~~

## 8. Забрана за неподкрепени твърдения

Агентите не трябва да въвеждат или повтарят:
- непотвърдени цени, абонаменти, MRR, ROI или спестявания;
- твърдение, че Metaview Application Review поддържа всички ATS от общия integrations directory;
- твърдение, че HORIZON има Metaview/Rippling API интеграция;
- твърдение, че auto language detection е имплементирано;
- твърдение, че production migration/RLS е приложена без проверен schema ledger;
- твърдение, че AI review е правно одобрено за recruitment decisions.

Ако няма доказателство — отбележете “непотвърдено” и посочете точното доказателство, което липсва.

## 9. Current implementation and verification status — merged 2026-12-07

PR #256 (`feat(workforce): add secure Welcome Desk candidate intake and review`) is merged into `main`.
Merge commit: `4b2670bb21664bc41862aaa20bc6eacb35ee3531`.
The `main` ref was verified identical to this merge commit.

### Implemented on main

- Tenant-scoped candidate document records and private Supabase Storage bucket, composite tenant-bound foreign keys, RLS and paper-signature human-verification guard.
- Candidate upload/list/verify/extract/delete API and Manager UI, audit events and Decision Trail.
- Server-side download validation checks exact byte count, SHA-256 and binary signatures for PDF/JPEG/PNG. Browser MIME and Storage `Blob.type` are not treated as proof of file format.
- PDF.js extracts actual PDF text, bounded to 20 pages and 6,000 characters. Optional image/scanned-PDF OCR uses Tesseract only with locally pre-provisioned language data via `WELCOME_DESK_OCR_LANG_PATH` and `WELCOME_DESK_OCR_LANGUAGES`; there is no runtime language-pack download.
- External AI processing of candidate document content is disabled by default. It requires `WELCOME_DESK_DOCUMENT_AI_ENABLED=true`, endpoint/key/model configuration, and an exact host in `WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS`. Remote hosts must use HTTPS; HTTP is allowed only for loopback.
- Live Ops message translation forwards worker message text (personal data) to an external provider only when `WELCOME_DESK_TRANSLATION_ENABLED=true` and the provider hostname is listed exactly in `WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS` (HTTPS; HTTP only for loopback). Without both, messages are stored and shown untranslated. Enable only after the provider is in the customer DPA/subprocessor list. Worker guidance (fixed legal copy, no personal data) is not gated; its `missing` query accepts only canonical paper-form/checklist document keys (unknown → 400), and provider calls use `redirect: "error"`.
- Candidate → onboarding performs the conditional candidate link before issuing the invite. Only the winning request issues an invite, preventing concurrent losing requests from rotating the winner's token.
- Candidate review decisions are evidence-linked and human-driven. No automatic rejection, ranking gate or candidate-stage mutation is allowed.

### Verified GitHub checks

- PR CI run #756 — **PASS**: lint, typecheck, complete tests, Agent Skills conformance, i18n checks and production build.
- Migration dry-run #38 — **PASS**: complete migration chain replayed in disposable PostgreSQL; the corrective migration `20261207154000_welcome_desk_candidate_documents_guard_fix.sql` applied cleanly and idempotently after 78 prior migrations; `supabase/tests/rls/welcome_desk_candidate_documents.sql` executed successfully in that disposable database.
- Main push CI run #757 — **PASS**: lint, typecheck, tests, Agent Skills conformance, i18n checks and production build.

### Remaining operational gates (not merge blockers)

- Production repository migrations are **APPLIED**: workflow #47934121520 verified 79 repository migrations through `20261207154000`, uploaded an encrypted backup, and passed the Render `/api/health` HTTP 200 check. Render is live on `main` commit `c47aa217`. This does not constitute OCR sample acceptance or AI processor/DPA approval.
- OCR code is present, but accuracy and runtime with the target German/Bulgarian/Romanian language data have not been accepted against representative sample files.
- External AI document processing remains disabled. Do not enable it until the processor/DPA, EU processing region, retention/deletion, access controls and permitted data transfers are reviewed and approved.
- There is no direct Metaview or Rippling API integration in this implementation.

PR #256 is merged. Any Production migration/deployment or AI-processing enablement remains a separate, owner-approved operation.


### Production tenant reconciliation — 2026-12-08

- Read-only Production audit executed; 0 organizations and 0 organization memberships exist.
- 24 records require later review (3 cases, 18 checklist items, 2 site messages, 1 candidate). All are unassigned because their canonical case/candidate organization IDs are NULL.
- The owners have no membership evidence. No proposed organization IDs were generated and no production rows were changed.
- Do not map until the genuine organization(s) and verified memberships exist. Then re-run the audit and require manual approval before any data update.
- The manager browser can still retain a stale invite path after another manager rotates the token; this is a separate UI follow-up and was not changed by the tenant audit.
