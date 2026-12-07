# Horizon Manager UI Handoff


> **Current implementation contract.**
> Live Ops language support is the worker's declared checklist language, fixed to `bg | ro | de`. There is no detection.
>
> - `welcome_desk_site_messages` has no `detected_lang` column and the messages API does not return one.
> - `LiveWorker` and `LiveMessage` carry only `language` / `original_lang`, typed `bg | ro | de`.
> - The translator receives the known worker language; there is no arbitrary ISO-language detection.
> - Candidate → onboarding is one server-side transition (`POST /api/horizon/welcome-desk/onboarding`), not two client calls.

## Component contract
- `StandortPanel` props: `{ locale: string }`. German (DE) is primary; `locale === "bg"` selects Bulgarian. No manual language switcher — the manager UI always follows the route locale.
- Worker checklist language is `"bg" | "de" | "ro"`; checklist keys are `"anmeldung" | "steuer_id" | "sv_nummer" | "krankenkasse" | "bankkonto" | "kindergeld"`; status is `"todo" | "in_progress" | "done" | "blocked" | "not_applicable"`.
- Live Ops language is the worker's declared language, fixed to `bg | ro | de` (`LiveWorker.language`, `LiveMessage.original_lang`). There is no detection. The manager always reads German (`translated_text_de`); the manager's German reply is translated into the worker's declared language (`translated_text_worker`). No manual language selection anywhere.
- Candidate stage is `"new" | "screening" | "offer" | "hired" | "onboarding"`; Live Ops pulse is `"on_site" | "issue" | "done" | null`.
- View is `"overview" | "people" | "hiring" | "live"`; the default landing view is `overview`.
- UI sub-components live in `components/welcome-desk/manager/` (`sidebar`, `topbar`, `overview`, `people`, `hiring`, `live`, `case-sheet`, `dialogs`, `types`).
- API failures use `{ code: string }` unless noted below.

## API contracts
- `GET /api/horizon/welcome-desk/checklist` (no query/body) returns `{ available, organizations, cases }`. `organizations: { organizationId: string, role: string }[]`; each case is `{ id, title, institution: string|null, organizationId: string|null, language: string, ownerId: string, owned: boolean, checklist: { key, status, note: string|null }[], progress: { total, applicable, done, blocked, percent, complete, nextStep: ChecklistStepKey|null }, checklistSaved: boolean }`.
- `POST /api/horizon/welcome-desk/checklist` body `{ name, employerName, language, organizationId? }`; `201` returns `{ available, caseId, checklist, progress, organizationId: string|null, invitePath: string|null }`.
- `PATCH /api/horizon/welcome-desk/checklist` body `{ caseId, stepKey, status, note? }`; response `{ available, caseId, checklist, progress }`. `409 { code: "ART9_CONSENT_REQUIRED" }` is a meaningful state.
- `POST /api/horizon/welcome-desk/invite` body `{ caseId }`; returns `{ invitePath: "/welcome-desk/join/{token}", expiresAt }` with `Cache-Control: no-store`. Each call rotates the token; the previous link stops resolving.
- `GET /api/horizon/welcome-desk/hiring` returns `{ candidates: Candidate[] }`; candidate row is `{ id, owner_id, name, role, site, language: WorkerLanguage, contact, stage: CandidateStage, onboarding_case_id: string|null, created_at, updated_at }`.
- `POST /api/horizon/welcome-desk/hiring` body `{ name, role, site, language, contact }`; returns `{ candidate: Candidate }` (`201`, initial stage `new`).
- `PATCH /api/horizon/welcome-desk/hiring` body `{ candidateId, stage, caseId? }`; `caseId` is required for stage `onboarding`; returns `{ candidate: Candidate }`. New onboarding moves use the endpoint below.
- `POST /api/horizon/welcome-desk/onboarding` body `{ candidateId }`; creates or recovers exactly one case, its checklist and invite, then links the candidate. Returns `201/200 { outcome: "created" | "recovered" | "already_onboarded", caseId, candidate, invitePath: string|null }`. Retrying the same candidate is safe.
- `GET /api/horizon/welcome-desk/checklist/{caseId}/documents` returns `{ documents: { id, name, mime, createdAt, viewUrl, downloadUrl }[] }`; URLs are signed links.
- `GET /api/horizon/welcome-desk/messages` returns `{ workers: LiveWorker[] }`, where worker is `{ caseId, name, site, language: WorkerLanguage, statusTag: Pulse, latestMessageAt: string|null, latestSenderRole: "manager"|"worker"|null, latestOriginalText: string|null, latestTranslatedTextDe: string|null }`.
- `GET /api/horizon/welcome-desk/messages?caseId={id}` returns `{ messages: LiveMessage[] }`; each message is `{ id, case_id, sender_role: "manager"|"worker", status_tag: Pulse, original_text, original_lang: WorkerLanguage, translated_text_de, translated_text_worker, created_at }`. The translator is called with the worker's known `bg | ro | de` language; there is no detection.
- `POST /api/horizon/welcome-desk/messages` body `{ caseId, text }`; returns `{ message: LiveMessage }` (`201`).

## State and interaction invariants
- Keep state hooks and shapes: `cases: SiteCase[]`, `orgs: Org[]`, `view`, `query` (global search), `dialogOpen`, `name`, `employer`, `language`, `organizationId`, `pending`, `error`, `copiedId`, `invitePaths`, `selectedCaseId`, `documents: CaseDocument[]`, `documentsLoading`, `documentsFailed`, `candidates: Candidate[]`, `candidatesLoading`, `candidateDialogOpen`, `candidateForm: CandidateIntake`, `candidatePending`, `pendingCandidateId`, `liveWorkers: LiveWorker[]`, `liveCaseId`, `liveMessages: LiveMessage[]`, `liveSiteFilter`, `liveReply`, `liveReplyPending`, `liveOriginalVisible`. Onboarding recovery is server-side; do not cache a candidate→case map in the browser.
- Checklist Realtime: channel `welcome-desk-checklist-{user.id}`, `postgres_changes` `*` on `public.welcome_desk_checklist_items`, filter `owner_id=eq.{user.id}`; reload checklist on change. Poll every 15s until subscribed; resume polling on channel error/timeout/close; clear timer and remove channel on cleanup.
- Live Ops Realtime: only while `view === "live"`; channel `welcome-desk-site-messages-{user.id}`, `INSERT` on `public.welcome_desk_site_messages`, same owner filter. On insert reload workers and that case's messages. Poll workers and selected-case messages every 10s; clean up timer/channel on exit.
- Candidates load when `view` is `"hiring"` or `"overview"` (pipeline snapshot). Live workers load when `view` is `"live"` or `"overview"` (live pulse); only `"live"` gets the realtime channel and 10s polling.
- Overview: 4 KPI cards (active workers, ready-for-site 6/6, pending/blocked steps, open site alerts), `Needs Attention` list (progress bar, blocked pill, opens the Sheet), `Live Site Pulse` (latest 5 workers, German text, jumps into `live`), `Hiring Pipeline Snapshot` (stage counts + `+ Add Candidate`).
- The top bar holds breadcrumb (`appName / view title`), global search input, alert bell (jumps to `live`), and one primary CTA: `+ Add Employee` (overview/people) or `+ Add Candidate` (hiring); none in `live`. The sidebar shows `Overview`, `People`, `Hiring` (count badge), `Live Ops` (alert badge) and a manager profile footer — no language toggle.
- Design tokens: `#F8FAFC` canvas, `#FFFFFF` cards with `1px border-slate-200`, `#111827` primary CTA buttons, no explanatory paragraphs.
- Preserve the controlled add-employee Dialog (`dialogOpen`; header button opens; submit creates case), candidate Dialog (`candidateDialogOpen`; header button opens; submit creates candidate), and detail Sheet (`selectedCaseId`; employee row opens; close button or `onOpenChange(false)` clears it). Sheet opens from `Boolean(selectedCase)` and loads documents for the selected id.

## Copy key structure
- `siteCopy.bg` and `siteCopy.de` share keys: `appName, navOverview, navPeople, navHiring, navLiveOps, title, overviewTitle, kpiActiveWorkers, kpiReadyForSite, kpiReadySub, kpiPendingDocs, kpiOpenAlerts, needsAttention, liveSitePulse, hiringSnapshot, searchPlaceholder, open, replyNow, blockedBadge, managerLabel, addEmployee, hiringTitle, addCandidate, candidateDialogTitle, candidateName, candidateRole, candidateSite, candidateContact, candidateCreate, candidateCreating, hiringEmpty, loadingCandidates, candidateNew, candidateScreening, candidateOffer, candidateHired, candidateStage, liveTitle, liveEmpty, liveSelectWorker, liveSite, liveAllSites, liveStatusOnSite, liveStatusIssue, liveStatusDone, liveMessage, liveReply, liveSend, liveOriginal, liveShowOriginal, liveHideOriginal, liveWorkerLabel, liveManagerLabel, liveTranslationFallback, liveSent, moveToOnboarding, movingToOnboarding, onboardingMoved, hiringFailed, details, close, checklist, documents, noDocuments, loadingDocuments, viewDocument, downloadDocument, dialogTitle, name, site, siteUnknown, language, organization, create, creating, empty, copyLink, copied, newLink, art9Blocked, failed, forbidden`.
- `stepShortLabel.bg`/`.de` map checklist step keys to compact manager labels (`anmeldung, steuer_id, sv_nummer, krankenkasse, bankkonto, kindergeld`).
- `statusLabel.bg`, `.de`, `.ro`: `todo, in_progress, done, blocked, not_applicable`.
- `workerCopy.bg`, `.de`, `.ro` share keys: `title, documentsTab, siteChatTab, pulseOnSite, pulseIssue, pulseDone, messagePlaceholder, sendMessage, chatEmpty, messageFailed, connectionFailed, managerLabel, youLabel, upload, chooseFile, send, sending, saved, referralNote, art9, art9Needed, missing, closed`.
- `art9Version` is also exported from `pilot-copy.ts`.
