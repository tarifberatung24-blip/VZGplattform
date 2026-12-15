# Tarifberater24 → HORIZON Alpha Team

Публичното приложение `https://tarifberater24.base44.app` е историческият източник на първоначалната каталогизация на услугите, а не техническа зависимост или source of truth за текущия runtime. HORIZON ги предоставя без отделна такса на потребители с достъп до платформата; реалната наличност и flow се определят от текущия Service Center, request API и entitlement logic. Не се пренасят цените от външното приложение.

## Интегрирани услуги

Осемте услуги са достъпни през HORIZON Service Center и `/zayavka?service=...`:

- Wohnsitzanmeldung;
- Abmeldung / Ummeldung;
- Steuererklärung;
- Krankenkassenwechsel;
- Gewerbeanmeldung;
- Führerschein-Umschreibung;
- Aufenthaltstitel — Beantragung & Verlängerung;
- Beglaubigungen & Übersetzungen.

Всеки service request се записва преди handoff-а. Payload-ът се изпраща към `horizon_alpha_service_v1` и съдържа service kind, lead Alpha agent, objective, required evidence и execution mode.

## Alpha Team поведение

Alpha Team автоматично:

1. класифицира услугата;
2. определя водещия specialist;
3. проверява кои данни и документи липсват;
4. подготвя draft, checklist или следваща стъпка;
5. връща резултата в HORIZON workflow-а за преглед.

Външни действия остават блокирани до човешко одобрение. Това включва подаване към Behörden, подписване, плащане, поръчка на превод/заверка, Kündigung, регистрация, изпращане на имейл и всяко действие, което създава правен или финансов ангажимент.

## Mapping

- административни документи: `document-intake`;
- данъчна декларация: `finance-tax`;
- Krankenkassenwechsel: `quality-safety` с човешка проверка на условията;
- Aufenthaltstitel: `quality-safety` заради критични срокове и институционално решение;
- преводи и заверки: `document-intake`, следван от partner handoff без автоматична поръчка.

## Какво не се обещава

HORIZON не обещава одобрение, възстановяване, икономия, издаване на Aufenthaltstitel, приемане от институция или определен административен срок. Публичната заявка не приема чувствителни документи; документите се добавят по защитения case flow, след като заявката бъде приета.

## Deployment requirement

За реален unattended handoff трябва да е конфигуриран подписан `AUTOMATION_WEBHOOK_URL` и `AUTOMATION_WEBHOOK_SECRET`. При липсващ webhook заявката се запазва и API връща `saved_not_forwarded`; при неуспешен webhook се връща `forward_failed`. Само при приет webhook handoff-ът е `forwarded`. Wizard-ът показва референция и честен статус; заявката не се губи при неуспешен handoff. Точният response contract е в `app/api/service-requests/route.ts` и `components/marketing/service-request-wizard.tsx`.

## Case и профилна комуникация

При authenticated потребител HORIZON създава case още при изпращане на заявката. Case-ът получава `service_request_type`, `alpha_team_lead`, `service_request_id` и intake facts, след което се поставя в `waiting_for_user`. В case-а се записва Alpha Team kickoff message и audit trail за `alpha_team_run_created` и `quality_safety_blocked`.

При guest заявка се създава pending `affiliate_requests` ред. След login потребителят използва reference-а си; `/api/service-requests/claim` проверява дали authenticated email съвпада с request email, създава owner-scoped case и свързва `user_id` и `case_id`. Dashboard автоматично показва case-а и води към `/guide/{caseId}`.

Това е единният комуникационен surface: Case Assistant route-ът е `/api/horizon/cases/{caseId}/assistant`, а документите, facts, drafts, tasks, approvals и audit събитията са в същия HORIZON case. Няма втори несвързан chatbot.
