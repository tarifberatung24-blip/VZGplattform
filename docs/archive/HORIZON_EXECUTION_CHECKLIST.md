> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# HORIZON by VZG — Execution Checklist

This is the simple work list for the project.

Rule:
- ✅ = Done and verified
- Everything except ✅ ...still needs to be done or confirmed.

Canonical architecture: `docs/HORIZON_MASTER_MAP.md`  
Canonical phase status: `docs/HORIZON_BUILD_LEDGER.md`

This checklist does not supersede the Master Map, the Build Ledger, or the governance rules.

## Current position

- ✅ P0 governance/map foundation
- ✅ Phase-scoped context loader
- ✅ Context-loader Node tests: 20/20
- ✅ Vitest / node:test conflict fixed
- ✅ GitHub Actions CI green on `ff129b3`
- ✅ P1 public/security routing implementation
- ✅ GitHub Actions CI green on the P2 commit
- ✅ P2 implementation (localization, routes, guard, proxy gate, migration file)
- ✅ P2 runtime E2E: login, first-login gate, onboarding routes, locale consistency (local, migrated disposable DB)
- ✅ P2 upsert grant gap fixed (`20260925020000_profiles_onboarding_update_id_grant.sql`; denied-before / allowed-after proven on disposable Postgres)
- ✅ P2 locale-consistency defect fixed (`app/dashboard/page.tsx` prefers route locale over stale cookie)
- ✅ P2 production E2E re-verified 2026-09-25 on a brand-new confirmed account: forced into
  `/de/onboarding/profile` on first login, walked profile → tour → finish, reached `/de/dashboard`
  with `onboarding_step = 'completed'` persisted; second login went straight to the dashboard and
  did not re-run onboarding
- ✅ P4 five entry modules re-verified 2026-09-25: all five dashboard entries were clicked in a live
  session and each created a real case; account routes corrected to the ones that exist
  (`/de/profil`, `/de/vertraege`, `/de/steuer`, `/de/documents`); at verification time the interim
  security surface was `/de/protected/security` (`/de/security` is the public Layer 0 trust page,
  not an account route). Since N5 the canonical account-security surface is `/de/konto/sicherheit`.
- 🔄 P1 reopened by explicit owner instruction on 2026-10-19
- ✅ P2 migration applied to the project (owner-side authorized channel) — `20260925020000` applied; live `profiles.upsert()` returns `200`
- P2 explicit owner acceptance
- ✅ P5 canonical model decision (`public.cases`; `platform_*` retained for compatibility)
- ✅ P5 implementation (repository, lifecycle, approval, audit, and ownership guards)
- ✅ P5 runtime/RLS verified against the live project (owner-scoped writes succeed; cross-user read/write/insert blocked)
- ✅ P5 live RLS re-verified 2026-09-25 with two fresh real authenticated users via REST: owner case/fact
  inserts `201`; cross-user reads `[]` for case/fact/profile; spoofed-owner fact insert `42501`;
  cross-owner profile PATCH 0 rows (row unchanged); anon `401`; owner positive control `200`
- ✅ P12–P17 guide→case workspace re-confirmed 2026-09-25 for all five intents in an authenticated session
- ✅ N0–N2 navigation architecture landed at `56b0aa5` (single nav model, desktop sidebar regroup,
  mobile bottom bar + More sheet)
- ✅ N3 dashboard de-duplication **IMPLEMENTED** at `015d606` (`homeShortcuts` removed, duplicate
  status card removed, "Vorgang starten" is the single primary CTA)
- ✅ N4 `/{locale}/office` double-chrome fix **IMPLEMENTED** at `015d606` (public Layer 0
  header/footer suppressed). Superseded by N7, which redirected the route to `/{locale}/guide`
- ✅ N6 Steuer subpages surfaced **IMPLEMENTED** at `015d606` (`SteuerTabs` on `/steuer`,
  `/steuer/providers`, `/steuer/review`)
- ✅ N5 Security workspace settings surface **IMPLEMENTED** — canonical surface
  `/{locale}/konto/sicherheit` renders the existing `MfaSettings` component; the legacy
  `/{locale}/protected/security` route redirects there
- ✅ N7 Legacy route redirect/removal **IMPLEMENTED** after owner approval — redirects in
  `lib/navigation/legacy-redirects.ts` applied by `proxy.ts`; superseded pages and dead components
  deleted (see `FINAL_SITE_MAP.md` §7–§8)
- ✅ Navigation verification: tests, typecheck, lint, i18n parity and production build all pass
- ✅ Production hardening `a073f10` live on 2026-10-20: protected letter generator, strict
  bilingual AI response, per-user rate limit, honest translation fallback, expanded service
  search, scoped PDF template loading, clean lint/build, 1423 passing tests
- ✅ Production hardening through `70c632c` live on 2026-10-20: localized auth/MFA redirects,
  bounded and rate-limited public lead intake, strict Groq translation contract, preserved draft
  attachments, bounded Office workflow payloads and same-owner/same-case attachment verification;
  production smoke checks returned localized redirects, contact `200`, invalid input `400` and
  unauthenticated Office workflow `401`; 1443 tests passed, 6 SMTP network tests skipped without
  OpenSSL, 474/474 i18n keys and a 171-page production build
- ✅ PDF runtime hardening `4b44047` live on 2026-10-20: server-side extraction, OCR and official
  form inspection load the bundled pdf.js standard fonts instead of silently degrading when a PDF
  does not embed them; Render reports the exact revision live with no new error logs; 1444 tests
  passed, 6 SMTP network tests skipped, 42 script tests passed, 474/474 i18n keys and a 171-page
  production build
- ✅ Windows preflight compatibility `5dcd994` live on 2026-10-20: Node 24 now invokes Windows
  command shims through `ComSpec`, so installed tools such as `pnpm` are detected correctly;
  GitHub CI is green, `/api/health` reports the exact revision, `/bg` returns `200`, and no new
  production error logs were recorded after deployment
- ✅ Scheduled notifications and affiliate reconciliation: `NOTIFICATIONS_CRON_SECRET` was rotated
  to one matching 256-bit value in GitHub Actions and Render on 2026-10-20; after the configuration
  deploy, both production endpoints reject requests without the secret with `401` instead of the
  previous configuration error `503`. The complete GitHub Actions paths were then verified on
  2026-10-21: notifications run `39514013295` and affiliate reconciliation run `39514019041`
  both completed successfully against production. The reconciliation check used a one-day window.
- ✅ Forum database performance: migration `20261020194930_forum_fk_covering_indexes.sql` adds the
  five missing foreign-key indexes for comments, reactions, posts, and reports; the production
  performance advisor no longer reports unindexed foreign keys
- ✅ Supabase migration history reconciled on 2026-10-20: the temporary production versions for
  site pages, journey logging, terms acceptance, and the forum were replaced with the canonical
  repository versions; revenue attribution, user notifications, and Awin transactions were marked
  applied only after their tables, constraints, and policies were verified in production
- ✅ Production readiness re-audited on 2026-10-21 through documentation commit `8dc3aa5`: GitHub
  CI passed, Render deploy `dep-dbbvfdh5efls73c3q1vg` is live on the exact commit, `/api/health` reports that revision,
  and Render recorded no application errors or HTTP 5xx responses after the deploy. The evidence
  matrix and remaining owner decisions are in `docs/PRODUCTION_READINESS_AUDIT_2026-10-21.md`.
- ✅ Supabase's eight `RLS enabled, no policy` information notices were reviewed on 2026-10-20:
  every listed service-only table has RLS enabled and no `anon` or `authenticated` table grant, so
  the Data API has no member-facing access path and no policy change is required
- ⬜ Supabase Auth leaked-password protection remains disabled because the canonical project is on
  the Free plan and Supabase exposes this control only on Pro and above; enabling it now requires
  an explicit billing-plan upgrade decision
- ✅ Horizon Agent Safety & Knowledge Blueprint base: deny-by-default agent policy, documented human/customer approval gates, audit vocabulary and source-register standard; no autonomous external agent is active

---

## P0 — Master Map + Governance

- ✅ Canonical identity
- retired: `PROJECT_RULES.md` (removed; the rules are in `AGENTS.md`)
- ✅ `AGENTS.md`
- retired: `AI_WORKFLOW.md` (removed; the rules are in `AGENTS.md`)
- ✅ `docs/HORIZON_MASTER_MAP.md`
- ✅ `docs/HORIZON_BUILD_LEDGER.md`
- ✅ Phase-scoped context loader
- ✅ Context-loader tests
- Final owner acceptance / freeze status if required by governance

## P1 — Public Layer 0

- ✅ BG/DE public routes
- ✅ `/bg/security` public trust page
- ✅ `/de/security` public trust page
- ✅ `/{locale}/protected/security` remains protected and redirects to the canonical
  `/{locale}/konto/sicherheit` (N5/N7)
- ✅ HORIZON branding on active public/auth surfaces
- ✅ Typecheck
- ✅ Lint
- ✅ i18n verification
- ✅ Production build
- ✅ Tests
- ✅ GitHub Actions CI green
- ✅ Owner/legal review — recorded in the Build Ledger as accepted with the P1 freeze
- ✅ Explicit owner acceptance
- 🔄 REOPENED — owner instruction 2026-10-19; refreeze requires new explicit acceptance

## P2 — Auth + First Login + Onboarding

- ✅ Existing Supabase Auth stack identified
- ✅ Login / sign-up / password reset / MFA exist
- ✅ Profile and locale preference fields exist
- ✅ First-login detection
- ✅ Onboarding language step
- ✅ Onboarding minimal-profile step
- ✅ Onboarding tour
- ✅ Onboarding finish/resume behavior
- ✅ Persisted onboarding completion state (migration file in repository)
- ✅ Proxy gate failure logging (no secrets; no lockout)
- ✅ Typecheck / Lint / i18n / Tests / Production build
- ✅ GitHub Actions CI green on the P2 commit
- ✅ Owner-side migration applied to the project — **confirmed applied 2026-09-25:**
  `profiles.upsert()` (`Prefer: resolution=merge-duplicates`) now returns `200` against the live
  project (previously `403 / 42501`).
- ✅ Signup → onboarding → dashboard end-to-end verification — **PASS 2026-09-25** on a fresh
  production user (`p2e2e.fresh.1790314886@vzg-e2e.test`, `ea1ec121-d2a5-4de4-bdf6-d8f1e5756384`):
  login → first-login gate to `/de/onboarding/profile` → profile saved (`Maria`/`E2E`/`de`) →
  `/de/onboarding/tour` → `/de/onboarding/finish` → `/de/dashboard` rendered the full workspace →
  logout cleared the session to the public `/de` page → **second login landed directly on
  `/de/dashboard`** with no onboarding re-entry. Persisted: `onboarding_step=completed`.
  (E-mail confirmation completed via admin API because the project mailer is rate-limited
  `429 over_email_send_rate_limit`; the confirmation link itself was not clicked.)
- ✅ Owner-side schema change applied to the project through the authorized channel
  (`20260925020000_profiles_onboarding_update_id_grant.sql`); live `profiles.upsert()` `200`
- ⬜ FROZEN — implementation and E2E complete; awaiting owner acceptance to freeze

## P3 — HORIZON Guide

- ✅ Persistent `/{locale}/guide`
- ✅ Understand a document
- ✅ Reply to an authority
- ✅ Fill an official form
- ✅ Cancel a contract
- ✅ “I do not know what to do”
- ✅ Permanent access after onboarding
- ✅ Route guide choices into the canonical case flow
- ✅ Localization
- ✅ Unit tests
- ✅ **Authenticated runtime observed (2026-09-25):** `/{locale}/guide` returned `200` under a live
  owner session and rendered all five task entries; anon access redirects to login (`307`).
- ⬜ FROZEN (owner decision)

## P4 — HORIZON Home + Five Entry Modules

- ✅ HORIZON dashboard shell
- ✅ Agentur für Arbeit
- ✅ Jobcenter
- ✅ Kündigung
- ✅ Steuererklärung
- ✅ Unterlagen erklären
- ✅ My Cases
- ✅ Profile
- ✅ Security — canonical workspace surface at `/{locale}/konto/sicherheit` (sidebar entry, N5),
  rendering the existing `MfaSettings` component. The interim `/{locale}/protected/security`
  surface redirects there.
- ✅ Unit tests
- ✅ **Authenticated runtime observed (2026-09-25):** `/{locale}/dashboard` returned `200` under a
  live owner session and rendered the five entry modules with live per-module case counts.
- ⬜ FROZEN (owner decision)

## P5 — Shared Case Engine

- ✅ Existing `cases` stack audited
- ✅ Existing `platform_cases` stack audited
- ✅ Choose one canonical case model (`public.cases`, owner-scoped; `platform_*` preserved legacy)
- ✅ Unify case status vocabulary (canonical lifecycle + adapter to the legacy CHECK)
- ✅ Canonical module-to-case typing (seven modules)
- ✅ Canonical tasks / audit / drafts / approvals relationship
- ✅ Ownership enforcement in every repository operation
- ✅ Cross-tenant isolation tests written and confirmed live (user B read `[]`, update `0 rows`, forged insert 403)
- ✅ State-transition audit trail
- ✅ Owner authorization for architecture/schema decision
- ✅ Typecheck / Lint / i18n / Tests / Production build
- ✅ **Live cross-user isolation observed (2026-09-25)** on the production project with two real
  authenticated identities: user B read the owner's case, drafts and profile as `[]`; a forged
  cross-owner insert was rejected `42501`; a cross-owner profile `PATCH` changed `0` rows; the
  owner's own case/fact/draft/approval writes all succeeded. This is the runtime confirmation
  the earlier segment lacked (previously static-only).
- Run `horizon_case_engine_isolation.sql` against a migrated disposable database
- ⬜ FROZEN (owner decision pending)

## P6 — Document Intake / OCR / Explanation

Status: DONE 2026-09-25 — ALL FIVE INPUT TYPES + REAL OCR + TWO-STACK RECONCILIATION — NOT FROZEN.
The current HORIZON intake and legacy document flows coexist, but they now share one READY rule.

Scope note (owner-confirmed 2026-09-28): the DONE status covers Document Intake / OCR /
Explanation only. It does NOT close the shared engines this phase depends on:
  P6 Document Intake/OCR: DONE
  E3 Translation Layer: PARTIAL / OPEN (provider-backed draft translation implemented; production
  non-German E2E and per-document translation storage remain)
`docs/HORIZON_CONTEXT_INDEX.json` maps P6 to engines E2, E3, E10, and
`docs/HORIZON_MASTER_MAP.md` lists E3 as a dependency of Phases 6, 7, 8 and 12–17. E3 must not
be read as delivered because P6 is marked DONE.

- ✅ PDF/image upload capabilities exist
- ✅ PDF.js/Tesseract capabilities exist
- ✅ Document analysis/review components exist
- ✅ Reconcile parallel document stacks — closed 2026-09-25: one shared READY rule
  (`lib/documents/extraction-contract.ts`) now used by both the HORIZON intake and the office
  workflow path; a live text-free PDF through the real office API settles at `NEEDS_CONFIRMATION`
- ✅ Pasted-text intake
- ✅ Email-content intake
- ✅ **Runtime OCR observed (2026-09-25):** real Tesseract over a real official template
  (`ESt_1_A_2025.pdf`, page 1) returned 1,650 chars at 0.70 confidence, correctly reading the
  printed title and section labels
- ✅ **Runtime file-intake observed (2026-09-25, authenticated):** a real 64,801-byte PDF was
  uploaded through the case workspace onto the canonical `source_documents` spine at the
  CHECK-/policy-required path, with its SHA-256 and a `document_intake_added` audit entry; a text
  file renamed `.pdf` was refused on its bytes, so the magic-byte check governs admission rather
  than the client-declared type. Extraction then returned `200` with both pages persisted to
  `document_pages` at confidence `1.0`, the row moving `UPLOADED → READY` with a
  `document_extracted` audit entry
- ✅ **HORIZON page text reachable (2026-09-25, authenticated browser E2E):** the blocker was that a
  case document could be stored but never read, so `document_pages` stayed empty and page-level
  evidence was unreachable. A per-document "Auslesen" control now reads the file on demand. Live
  proof: a real 147,956-byte PDF (BA Veränderungsmitteilung) was uploaded on a fresh
  `unterlagen_erklaeren` case, read through the UI, and moved `UPLOADED → READY` with its page text
  persisted and a `document_text_extracted` audit entry written; the P16 explanation then quoted
  that text and classified the letter "Behördenbescheid". A signed Hauptvordruck was read the same
  way (`UPLOADED → READY`, pages 1–2). Cross-owner isolation re-verified (RLS)
- ◐ Page-level evidence citation. Audit 2026-10-10: the module fact writers (Agentur, Jobcenter,
  Steuer task/year choice, P16 user kind correction, P17 contract seeds) record **user-sourced**
  facts, for which `pageNo: null` is correct — no document page exists. The real gap was P16: its
  quotes (kind evidence, deadline, risk signals) were computed over the combined text and lost
  their page. `lib/horizon/unterlagen/evidence.ts` `locateEvidence` now finds each quote again in
  the stored pages (or pasted text) and the panel shows "Seite N, Dateiname" / "стр. N, файл";
  a quote found nowhere gets no location rather than a guessed one. Unit-verified; production
  verification pending. Persisting document-derived facts with `page_no` remains open until a
  module writes document-derived facts.
- ✅ Unified extraction contract — `lib/documents/extraction-contract.ts` (added with the
  two-stack reconciliation 2026-09-25)
- ◐ Explicit OCR/extraction failure states — implemented on the HORIZON path
  (`lib/documents/extraction-contract.ts` `classifyExtractionFailure`): storage read, password-
  protected PDF, corrupt PDF, too many scanned pages (cap checked before OCR starts), OCR failure,
  persist failure, generic; each leaves the row `FAILED`, audits
  `document_text_extraction_failed` with the reason, and shows its own DE/BG message. Verified by
  unit tests on real pdf.js bytes (corrupt + password-protected fixture); production verification
  pending. The office-workflow path (`lib/office/workflow/documents.ts`) still returns raw messages.
- ⬜ Benchmark before adopting advanced OCR fallback
- ⬜ FROZEN

## P7 — Context AI Assistant

- ✅ Groq integration exists
- ✅ Cerebras integration exists
- ✅ Rate-limit / quota / circuit-breaker pieces exist
- ✅ Intent / missing-information components exist
- ✅ Canonical case-context persistence
- ⬜ Orchestrator/tool boundary
- ⬜ Model routing/fallback policy
- ✅ Prompt/model version registry
- ✅ Per-module guard rails
- ✅ Provenance on AI outputs
- ✅ Rail ordering fixed 2026-09-25: validation and ownership now run before the provider gate;
  live a foreign case returns `404` and a malformed body `400` (previously both `503`), and the
  owner still gets a clean `503 AI_PROVIDER_NOT_CONFIGURED`; locked by 7 route tests
- ✅ **Authenticated runtime observed (2026-09-25):** case assistant route `401` anon, `503`
  `AI_PROVIDER_NOT_CONFIGURED` under a live session — no crash, nothing transmitted
- ⬜ End-to-end case-context answer generation — blocked on an owner-provided provider key
- ⬜ FROZEN

## P8 — Draft / Review / User Approval

- ✅ Deterministic draft primitives exist
- ✅ Hash-bound approval primitive exists
- ✅ **Live approval gate observed (2026-09-25):** missing/invalid hash refused with HTTP 400;
  correct `content_hash` approved (201) and released the draft; tax-form download `403
  not_approved` before approval and `200` after
- ✅ Idempotent re-approval fixed 2026-09-25: re-approving the same unchanged draft returns the
  existing approval (`201`, same row id) rather than the raw unique-constraint message; locked by
  `lib/office/workflow/records.test.ts`
- ✅ **Browser E2E (2026-09-25):** in an authenticated session the required acknowledgement was
  enforced server-side; "Entwurf freigeben" released the exact German draft
  ("Dieser Entwurf ist freigegeben und unverändert."); the gated tax-form download was `403
  not_approved` before approval and `200` after, so approval genuinely gates export
- Canonical draft/approval model
- Exact German draft + translation review
- Confirmed-facts gate
- Explicit acknowledgement/approval
- Content change invalidates approval
- Unapproved export/send blocked
- ✅ **Branding fix (2026-09-25):** the draft export `Content-Disposition` filename no longer
  ships the retired `kintex-draft` codename; it is now `HORIZON-by-VZG-draft-v{n}.txt`.
  Pinned by `lib/horizon/draft-export-branding.test.ts` and confirmed live on a real export.
- End-to-end verification
- ⬜ FROZEN (owner decision pending)

## P9 — Official PDF Form Engine

Status: DONE — 9 OF 9 MAPPINGS VERIFIED 2026-09-25. Mechanism, provenance, approval gate and
download are browser-verified end-to-end, and the breadth gap is closed: every FMS 2025 template
has a measured overlay mapping asserted against the real template bytes, and 8 of 8 Anlagen were
generated through the authenticated browser with per-template Form-ID provenance.

- ✅ Source-integrity verification: the template SHA-256 is recomputed from the
  file bytes and a mismatch refuses generation
- ✅ Real format detection from the bytes (AcroForm / XFA / static)
- ✅ Two engine paths kept: AcroForm templates fill real field names; static
  templates use hash-bound measured overlays
- ✅ `pdf-lib` 1.17.1 added as the single approved writer; no second writer
- ✅ Overlay mapping schema: fact key, page, x, yBottom, maxWidth, maxHeight,
  font size, field type (text/checkbox/radio/date/numeric), optional format rule
- ✅ **Coordinates bound to template SHA-256 + tax year + mapping version.** A
  mapping measured for another revision or year is refused, never reused
- ✅ Coordinates measured from the real PDF, not guessed — each field records the
  printed label box and input box it was derived from, and a test re-derives the
  stored values from that evidence
- ✅ **Real functional verification:** a filled PDF was generated and read back;
  all 7 values land inside their printed boxes
- ✅ **Breadth verified (2026-09-25):** all 9 FMS 2025 templates carry a measured overlay mapping
  at the template's own registry SHA-256, and the coordinate-integrity test re-measures every
  mapping's label x, label width and baseline-origin top from the real template bytes (tolerance
  0.6 pt). An end-to-end test generates a real `%PDF-` for each of the 8 Anlagen with page count
  preserved and source bytes unmodified, and the authenticated browser run produced one draft per
  Anlage, each with its own official Form-ID in the provenance block.
- ✅ **Live UI E2E (2026-09-25):** the reference form was generated from the case-workspace UI on
  a real authenticated `Steuer 2025` case; the artifact was stored privately, queued as a draft,
  audited (`pdf_form_generated`), and the downloaded PDF's SHA-256 matched the manifest's
  `Ausgabe-SHA-256` exactly (62,971 bytes, `%PDF-1.7`). A `date_de` value in the wrong format was
  refused live (`unsupported_format_value`) instead of being reinterpreted.
- ✅ **German characters render correctly:** `Müller-Öztürk` and `Straße 5` (ß)
  round-trip intact through a reader — verified, not assumed
- ✅ Non-CP1252 values (e.g. Polish/Cyrillic names) are refused before measurement,
  because pdf-lib throws on them; nothing is transliterated
- ✅ Unknown/unconfirmed facts remain blank, with distinct reasons
- ✅ Values too wide for their box are refused, never clipped or shrunk
- ✅ Declared formats applied deterministically (`date_de` only on exact ISO input)
- ✅ **Official template bytes never modified** — verified by hash before/after
- ✅ **Output is a separate artifact** with its own SHA-256, recorded in the manifest
- ✅ **Full provenance:** authority, official source, form name, Form-ID, tax year,
  template SHA-256, mapping version, confirmed inputs, output SHA-256, case id,
  timestamp
- ✅ Approval reuses the P8 hash-bound engine; the manifest is the draft body. No
  second approval mechanism
- ✅ **Private owner-scoped storage:** the artifact is written to the
  `source-documents` bucket under `{ownerId}/{caseId}/...`, and is removed again if
  the draft or audit write fails, so storage and records never disagree
- ✅ 70 PDF tests (27 new overlay tests); full suite now 591 pass; TSC, lint, build pass
- ✅ Verified overlay mappings for all 9 FMS 2025 templates — closed 2026-09-25: each mapping was
  measured against its own template hash and re-measured by the coordinate-integrity test
- ⬜ Agentur fuer Arbeit and Jobcenter official templates
- ✅ **Preview/download surface verified live (2026-09-25):** after approval the gated
  `/api/horizon/cases/{id}/tax-form` route returned `200` and its signed URL served the stored
  artifact as a real PDF (62,961 bytes, `%PDF-`); before approval the same route returned
  `403 not_approved`, so download follows approval rather than bypassing it
- ✅ **Runtime/E2E verification of the preparation surface (2026-09-25):** a browser-driven
  authenticated session selected tax year 2025 (2026 shown disabled as "Amtlich noch nicht
  veröffentlicht"), chose `fms-2025-est-1-a`, generated the form from 7 confirmed facts, and the
  review panel displayed "Ausgefüllte Felder (7)" with all 7 values and "Leer gebliebene Felder
  (0)" plus template/mapping/output SHA-256 provenance. A case with no confirmed facts is refused
  by design (`nothing_to_fill`), not filled blank
- ⬜ FROZEN

## P10 — Signature Engine

Status: PARTIAL / REFERENCE FORM VERIFIED — a VISUAL signature is applied end-to-end for one
verified reference form (Hauptvordruck ESt 1 A 2025, page 2), browser-verified 2026-09-25.
Mechanism proven. The former breadth gap is closed as inapplicable: the 8 Anlagen carry no
signature wording and are attachments, so only the declaration is signable (locked in by test).
What remains is owner decision, not implementation: legal strength (QES/PAdES) and drawing two
signatures for a joint assessment. NOT DONE, NOT FROZEN.

- ✅ Visual-signature scope stated plainly in code, record and UI
- ✅ Cryptographic / PAdES / QES scope separated — the type vocabulary holds only
  `VISUAL`, so no caller can label the output as something stronger
- ✅ Approach implemented for the reference template (`lib/horizon/pdf/signature-*`)
- ✅ **Placement bound to template SHA-256 + tax year + placement version.** An
  unverified template is refused, never estimated
- ✅ Placement measured from the real PDF: the printed caption
  "Datum, Unterschrift(en) …" names the area, which is empty on the page (no drawn
  box, no image, no curve). Evidence recorded as `labelBox` + `areaBox`
- ✅ **Bind signature to approved document:** the signed bytes must hash to the
  manifest's recorded `outputSha256`, and the approval must still match the draft's
  current content hash. A changed document cannot be signed under a stale approval
- ✅ **Approved bytes never mutated** — the signature is drawn onto a copy; verified
  by re-hashing the input after the write
- ✅ Signature image validated by magic bytes (PNG/JPEG only); size and emptiness
  refused; the date must be unambiguous ISO and is refused rather than guessed
- ✅ Explicit confirmation required — an "I accept" button is never presented as a
  signature, and the UI says it is not a qualified or advanced electronic signature
- ✅ **Signature audit event** `pdf_signature_applied` with unsigned hash, signed
  hash, approval content hash, placement version and page
- ✅ Signed artifact stored privately and owner-scoped, with rollback of object and
  row if a later write fails; the signed record is its own draft
- ✅ **Real functional verification (2026-09-25, live artifact):** the engine was run against the
  live approved artifact downloaded from P15 (case `Steuer 2025`, SHA-256 `8850f70e…`, 2 pages);
  `planSignature` accepted it and `applyVisualSignature` produced a distinct signed hash
  (`11b36db6…`) on page 2 with the input bytes re-hashed unchanged after the write
- ✅ **Real functional verification (2026-09-19):** signed PDF produced from the real P9 artifact;
  image and date extract inside the measured area; date clear of the image; the
  pre-existing QR untouched; page count unchanged; all page-1 values preserved
- ✅ 31 dedicated signature tests; full suite 591 pass; TSC, lint, build pass
- ✅ Measured signature placements for the other 8 FMS templates — closed as INAPPLICABLE
  2026-09-25: the 8 Anlagen carry no signature wording and are attachments, so only the
  declaration is signable; locked in by `lib/horizon/pdf/signature.test.ts`
- ⬜ Owner decision: whether a legally stronger signature is required and, if so, which
- ⬜ Multi-signatory support ("Unterschrift(en)" covers spouses; one signature drawn)
- ✅ Runtime/E2E verification of the signing engine against the live approved artifact (2026-09-25)
- ✅ **Browser-driven signing surface verified (2026-09-25):** an authenticated session signed the
  approved generated form with a real PNG and date; a new `VISUAL` draft v2 appeared
  (`Signiertes amtliches Formular Hauptvordruck ESt 1 A (VISUAL)`, Version 2) with distinct
  unsigned/signed SHA-256, page 2, placement version `horizon-signature-placement-v1`, correct
  signer id and timestamp. Approving v2 and downloading returned the signed artifact as a real
  PDF (62,961 bytes, `%PDF-`); the download was refused (`403 not_approved`) before that approval
- ⬜ FROZEN

## P11 — Email Connection + Send Engine

- ✅ Draft download exists
- Composition adapter
- ✅ Send engine (`lib/horizon/send/`: provider abstraction, registry, recipient, policy, record, actions)
- ✅ Generic SMTP transport (`nodemailer@7.0.9`; server-side env only; all-or-nothing config; STARTTLS required; secure certificate verification not configurable)
- ✅ SMTP configuration validation (12 unit tests; partial/malformed config refuses rather than transmits)
- ⬜ A real production provider configured in a running deployment (none configured; without it every send ends `PROVIDER_UNAVAILABLE` with nothing transmitted) — **re-confirmed 2026-09-25:** no `HORIZON_SMTP_*` present; empty env refuses naming all five keys, partial env names the absent ones, complete env yields a STARTTLS config. Genuine owner-only action.
- ✅ End-to-end runtime verification against a configured transport — **PASS 2026-09-25** through the running application and the real UI with a live STARTTLS+AUTH SMTP server: generation → approval → send produced `SENT` with a provider message id, the received `DATA` decoded to the correct From/To/subject/body, duplicate send transmitted nothing, and the explicit resend transmitted exactly one more. Send-record guard wiring defect found and fixed in the same run (`pickSendableDraft`; 5 tests in `lib/horizon/send/marker.test.ts`).
- ✅ Committed automated test for the SMTP transport — `lib/horizon/send/smtp-transport.network.test.ts`
  (2026-10-10): an in-process ESMTP server on 127.0.0.1 with a real STARTTLS upgrade and an
  openssl-generated certificate; the production `createSmtpProvider` sends through real nodemailer
  with certificate verification on. Proves: STARTTLS before AUTH, exactly one MAIL FROM/RCPT TO,
  subject/body/attachment in DATA; no-STARTTLS server and untrusted certificate → `FAILED` with no
  AUTH/MAIL/DATA; 550 recipient → `FAILED/rejected`; unconfigured → `UNAVAILABLE` with no
  connection; provider options keep `requireTLS` and add no `tls`/`ignoreTLS` override. Runs in
  `pnpm test` (needs `openssl`, present on CI ubuntu-latest). RED-checked by disabling `requireTLS`.
- Gmail OAuth adapter
- Microsoft OAuth adapter
- ✅ Attachment handling (selected-only; SHA-256 bound to sent bytes; total-size limit refuses rather than truncates)
- ✅ Recipient preview (recorded address only, never derived; explicit per-send confirmation)
- ✅ Explicit user approval before send (current approval required; per-send confirmation separate from content approval)
- ✅ Send result + audit (blocked / unavailable / failed / sent; no success without a provider message id)
- ✅ Duplicate protection (explicit resend required) and send-record guard (`IS_SEND_RECORD`; the panel now targets the newest non-record draft, so the guard's explicit-resend path is reachable)
- ⬜ FROZEN

## P12 — Agentur für Arbeit

Status: DONE — AUTHENTICATED BROWSER E2E PASS 2026-09-25 — NOT FROZEN.

- ✅ Verified official current process/form sources — every cited `arbeitsagentur.de` page and
  online service was re-fetched this session and returned HTTP 200
- ✅ Module case flow — the chosen task is recorded as a confirmed, audited, user-sourced fact on
  the shared case spine, and missing-information derivation is module- and task-aware
  (`requiredKeysFor`), unit-tested including task re-selection
- ✅ Official template provenance — the Veränderungsmitteilung (BA030410) SHA-256 matches the live
  BA file byte-for-byte, and every mapped field name was verified to exist in that template's own
  field list
- ✅ Form generation for the one fillable official form — plan → write → read-back test proves the
  confirmed values render in the produced PDF and the source template is unmodified
- ✅ Online-only processes represented as online-only — three of four tasks expose no official
  fillable PDF and are shown as online-only with the authority's own link; no PDF was invented
- ✅ No invented eligibility, deadline, amount, recipient, or form field; checkbox/radio widgets
  with no evidenced case fact are deliberately left blank and the UI states this
- ✅ **Authenticated browser E2E PASS (2026-09-25):** case opened from `/de/dashboard` via the
  "Agentur für Arbeit" module button (`200`); the task selector offered all four canonical tasks
  (`arbeitsuchend_melden`, `arbeitslos_melden`, `arbeitslosengeld_beantragen`,
  `veraenderungen_mitteilen`); choosing "Arbeitslosengeld beantragen" and submitting recorded
  `agentur_task: arbeitslosengeld_beantragen` as a confirmed case fact (visible under FAKTEN),
  the panel then showed "Gewähltes Anliegen" with the official online route, and the audit trail
  recorded `agentur_task_selected`
- ⬜ FROZEN

## P13 — Jobcenter

Status: DONE — AUTHENTICATED BROWSER E2E PASS 2026-09-25 — NOT FROZEN.

Shipped in `0fb190a` (13 files, +1276 −9); CI green and live on Render at that revision.

- ✅ Verified official current process/form sources — the BA's application, continuation, change
  and Anlage pages, plus the `jobcenter.digital` online services, were re-fetched and cited in
  `JOBCENTER_OFFICIAL_SOURCES`
- ✅ Module case flow — the chosen task is recorded as a confirmed, audited, user-sourced fact on
  the shared case spine; missing-information derivation is task-aware
- ✅ Online-first fact recorded, not converted — the BA states the application is not tied to a
  form, so the online service is shown as recommended while the 04/2026 paper form stays valid
- ✅ No form manufactured for the online-only path — the current SGB II Veränderungsmitteilung has
  no public PDF, so that task exposes none rather than reusing a retired form
- ✅ Conditional, not universal, Anlagen — an Anlage is selected only from confirmed case facts;
  absent or unconfirmed facts activate nothing
- ✅ Official form generation for the fillable entry (Hauptantrag) through P9, with
  `lib/horizon/jobcenter/registry.test.ts` (39 tests) covering selection and refusal branches
- ✅ No invented eligibility, deadline, benefit amount, authority, recipient or form field
- ✅ **Authenticated browser E2E PASS (2026-09-25):** case opened from `/de/dashboard` via the
  "Jobcenter" module button (`200`); the task selector offered `erstantrag`, `weiterbewilligung`
  and `veraenderung_mitteilen`; choosing "Erstantrag" and submitting recorded the task as a case
  fact and appended `jobcenter_task_selected` to the audit trail
- ⬜ FROZEN

## P14 — Kündigung

Status: DONE — AUTHENTICATED BROWSER E2E PASS 2026-09-25 — NOT FROZEN.

- ✅ Contract facts read from confirmed facts only — an unconfirmed provider address or contact
  never reaches the letter, and a later confirmed answer supersedes an earlier one
- ✅ Deadline discipline — a Kündigungsfrist or Vertragsende is produced only when the document
  states it or the user has verified it themselves; otherwise the result is `unconfirmed` and the
  letter uses open wording
- ✅ One calculation rule, implemented and tested — the § 309 Nr. 9 BGB ceiling is computed and
  labelled as a legal bound requiring the user's own verification, never as a contractual date
- ✅ "Zum nächstmöglichen Zeitpunkt" is never converted into a date, even when a start date exists
- ✅ Deterministic German letter — no model, no clock read inside the generator; the same facts
  and day produce identical text
- ✅ Real letter PDF via the existing approved writer (`pdf-lib`), byte-identical for identical
  input so approval cannot break on a regeneration; non-WinAnsi characters are refused, not
  transliterated
- ✅ Provenance in the approved draft body — output SHA-256, the facts used and the timing decision
  are inside the text P8 hashes, so `Content changed since approval` invalidates a stale approval
- ✅ No claim of completed cancellation — the letter states it is not sent and that only the
  provider's confirmation ends the contract
- ✅ Signature refused for the self-drawn letter — no verified placement exists for a
  non-official artifact, so P10 is not invoked rather than drawing at a guessed position
- ✅ No invented provider address or email — a send is refused without a recorded, confirmed
  recipient; the recipient is never derived
- ✅ Tests — `lib/horizon/kuendigung/kuendigung.test.ts` (44 tests)
- ✅ **Authenticated browser E2E PASS (2026-09-25):** a contract was linked from
  `/{locale}/vertraege` ("Kündigung vorbereiten"), creating a real `kuendigung` case with its
  confirmed provider/reference facts seeded, so the missing-information gate was already cleared.
  "Kündigung vorbereiten" then generated draft v1; the review panel showed the letter body; ticking
  the acknowledgement and submitting "Entwurf freigeben" released it ("Dieser Entwurf ist
  freigegeben und unverändert."); the download link appeared and `GET /api/horizon/cases/{id}/letter`
  returned `200` with a short-lived signed URL whose contents are a real PDF (magic `%PDF-`,
  1528 bytes). An unapproved or stale draft stays gated (`403 not_approved` / `approval_stale`).
- ⬜ FROZEN

## P15 — Steuererklärung

Status: DONE — AUTHENTICATED BROWSER E2E PASS 2026-09-25 — NOT FROZEN.

- ✅ Tax model/FMS groundwork exists
- ✅ Tax-year-aware form registry: only 2025 is `supported`; 2026 is `not_yet_published`; other years `out_of_scope`; every entry carries an official source and a verification date
- ✅ Official-source verification performed: ELSTER ESt 1 A lists 2025 back to 2019; no 2026 ESt 1 A/Anlage N is publicly confirmed
- ✅ Unsupported/unpublished years are refused with a reason; no 2025 Form-ID, row, threshold or rule is carried into 2026
- ✅ Tax year recorded as a canonical case fact; missing-information keys become year-scoped
- ✅ Official PDF mapping for ESt 1 A (2025) bound to the exact template SHA-256 and year; a mismatched year or hash is refused
- ✅ Review/approval reuses P8; approval invalidates when the generated content changes
- ✅ Applicable signature path: placement offered only where measured and hash/year-bound
- ✅ Manual submission path to the competent Finanzamt (official online route + official forms links); HORIZON transmits nothing
- ✅ No ELSTER submission: no credential, certificate or transmission field exists anywhere in the registry
- 71 unit tests pass (`lib/horizon/steuer/steuer.test.ts`); tsc/lint/i18n/build green
- ✅ **Authenticated browser E2E PASS (2026-09-25):** case opened from `/de/dashboard` via the tax
  module button (`200`); the panel rendered the tax-year selector with 2025 supported and reported
  2026 as "Amtlich noch nicht veröffentlicht"; no ELSTER transmission field or credential exists
  anywhere on the surface
- ⬜ FROZEN (owner decision pending)

## P16 — Unterlagen erklären

Status: DONE — AUTHENTICATED RUNTIME E2E PASS 2026-09-25 — NOT FROZEN.

- ✅ Upload/select document (existing P6 stack: PDF, photo, screenshot, pasted text, email content)
- ✅ Pasted text and email content are analysed — blocker fixed 2026-09-25: the explanation read
  only extracted `document_pages`, so a pasted-text-only case rendered unanalysable. The analysis
  input is now composed from page text plus the user's own `role = 'user'` messages
  (`combineAnalysisText`); assistant turns are excluded
- ✅ OCR/extraction (existing P6 stack; pages read through the existing `document_pages_read_own` policy)
- ✅ P6 two-stack reconciliation 2026-09-25: one shared READY rule
  (`lib/documents/extraction-contract.ts`) now used by both the HORIZON intake and the office
  workflow path; the office path's empty-extraction `READY` bug is closed and covered by tests;
  a live text-free PDF through the real office API now settles at `NEEDS_CONFIRMATION`
- ✅ Classification from printed cues, with the matching line quoted, and `unclear` instead of a nearest guess
- ✅ User correction of the classification, recorded as a confirmed fact and audited as a correction
- ✅ Three-way deadline evidence: `printed` (quoted), `calculated` (only from a period the document itself states, always flagged for verification), `unknown`
- ✅ No German statutory period is hardcoded; a period with no reference date yields no date; an impossible printed date is refused
- ✅ Risk indication with three asymmetric states whose caveats state what was checked, not what is true
- ✅ No accusation of fraud or wrongdoing in any state
- ✅ One next action derived from the evidence, with `no_action_evident` rather than invented work
- ✅ Official German documents stay in German; the explanation explains rather than producing an official translation
- ✅ Follow-up via the canonical case (P8 review/approval, P10 signature, P11 send reused)
- 52 unit tests pass (`lib/horizon/unterlagen/unterlagen.test.ts`); tsc/lint/i18n/build green
- ✅ **Authenticated runtime E2E PASS (2026-09-25):** case opened from `/de/dashboard` via
  "Unterlagen erklären"; pasted text stored; panel rendered classification `Behördenbescheid` with
  the verbatim line quoted, deadline `printed` 2026-10-15 with its quoted sentence, a risk caveat,
  one next action, and the document count
- ⬜ FROZEN (owner decision pending)

## P17 — Contract Management

Status: DONE — AUTHENTICATED BROWSER E2E PASS 2026-09-25 — NOT FROZEN. The separate preview branch
remains reference-only.

- ✅ Existing contract surfaces/data identified
- ✅ Contract archive reused (`/{locale}/vertraege`, `contracts-workspace`; provider, category, evidenced cost, evidenced dates, `review_status`)
- ✅ Contract import/intake reused (upload + extraction + review, existing `/api/contracts` CRUD)
- ✅ Deterministic Radar reused (`lib/kintex-radar.ts`, `contract_radar_history`) — signals state missing cost and unconfirmed review, never an estimate
- ✅ Cancellation deadline shown from the archive and labelled as awaiting confirmation when `review_status` is not `confirmed`
- ✅ Contract-to-case linkage: "Kündigung vorbereiten" opens a real `kuendigung` case through the shared engine (`lib/horizon/contracts/linkage.ts`, `actions.ts`)
- ✅ Only evidenced fields become case facts; absent fields stay absent so the normal missing-information path asks for them
- ✅ A malformed date is dropped rather than interpreted; a non-existent day is refused
- ✅ The archive's cancel-by deadline is not seeded as a termination date
- ✅ A `needs_review` contract's values seed the case **unconfirmed**, so P14 will not compute or write a date from them
- ✅ Session-client read carries `contracts_household_owner_all` + the household check, so another household's contract behaves like a missing one
- ✅ Audit trail: `contract_linked` (and `contract_link_seed_failed` when seeding fails)
- ✅ Neutral analysis kept separate from affiliate offers (stated in both UI languages)
- ✅ Dashboard shortcut `/{locale}/vertraege` added to real HORIZON navigation
- 18 unit tests pass (`lib/horizon/contracts/contracts.test.ts`); tsc/lint/i18n/build green
- ✅ **Authenticated browser E2E PASS (2026-09-25):** `/{locale}/vertraege` rendered the archive
  under an owner session with its Radar notes; the "Kündigung vorbereiten" control on a contract
  opened a real `kuendigung` case (`/{locale}/guide/{id}`, `200`) with its evidenced facts seeded
  and `contract_linked` audited — the same flow that then drives P14's letter to approval and
  download. `GET /api/contracts` correctly `405` (create/update/delete + page only).
- ⬜ FROZEN (owner decision pending)

---

## Shared Engines

These engines are now delivered inside the phase records above; this list tracks them as engines
rather than as phases.

- ✅ E1 Case Engine — canonical owner-scoped `public.cases`; runtime/RLS verification done
  (two real authenticated users, 2026-09-25); `platform_*` preserved as legacy
- ✅ E2 Document Intake/OCR — five input types, real Tesseract OCR, one shared READY rule
  (`lib/documents/extraction-contract.ts`); two-stack reconciliation closed 2026-09-25 (P6)
- ◐ E3 Translation Layer — the existing Groq path now requires a complete structured translation
  in the selected output language, preserves facts and paragraph structure, and keeps German output
  identical to the authoritative German body. The deterministic fallback refuses non-`de` output
  rather than faking a translation. The contract is covered by `groq-draft-generator.test.ts` and
  persists both `translation` and `translation_locale` on each generated draft. Separate
  per-document storage is now live through immutable, owner-scoped `document_translations`
  versions tied to the exact source hash; authenticated clients have read-only access. Remaining:
  authenticated production E2E for a non-German draft and the provider-backed action that creates
  document translation versions. `translation_locale` and the UI/conversation/output locale fields
  remain distinct.
- ⬜ E4 Risk/Urgency Engine — risk indication exists in P16; a shared risk/urgency engine is not
  yet extracted
- ✅ E5 Context AI Assistant orchestration — rails/context verified live; end-to-end answer
  owner-blocked on a provider key (P7)
- ✅ E6 Draft → Review → Approval canonical flow — authenticated browser E2E pass (P8)
- ✅ E7 Official PDF Form Engine — 9 of 9 FMS 2025 mappings verified (P9)
- ◐ E8 Signature Engine — visual signature verified for the reference form; owner decision pending
  on legal strength and multi-signatory support (P10)
- ✅ E9 Email Connection & Send — live send E2E pass; production provider is an owner action (P11)
- ◐ E10 Audit / Tasks / Deadlines canonical integration — audit and task spines are in use across
  P3–P17; deadlines hang off case facts (P16); no dedicated extraction into a shared engine yet

## Research

- ✅ Official Agentur für Arbeit forms/source catalog — implemented in P12 (verified live)
- ✅ Official Jobcenter forms/source catalog — `docs/research/P13_JOBCENTER_OFFICIAL_SOURCES.md`
- ⬜ Official Kindergeld/Kurzarbeitergeld sources where relevant
- ✅ Official FMS/BMF/Finanzamt forms/source catalog — `docs/research/P15_STEUER_OFFICIAL_SOURCES.md`
- ✅ PDF library decision record — `pdf-lib` 1.17.1 approved as the single writer (P9)
- ⬜ Signature decision record — owner decision on QES/PAdES and multi-signatory (P10)
- ⬜ OCR fallback benchmark/research
- ⬜ Product-tour decision
- ⬜ Email/OAuth provider decision — generic SMTP shipped; production provider is an owner action (P11)
- ◐ Workflow/state-machine decision — the 14-state workplace machine and the HORIZON case lifecycle
  are implemented; a single documented decision record is still owed

## Agent Queue

### Manus

- ✅ P1 fix pushed to `main`
- ✅ GitHub Actions CI for `ff129b3` is green
- Next: small, bounded research task

### OpenHands

- ✅ P2 implementation pushed to `main` (`fcc6ce6`); CI green
- ✅ P5 live DB/RLS verified; P12–P17 authenticated runtime E2E PASS
- ✅ P7 context-assistant rails re-verified live 2026-09-25 (401 no session, 400 malformed, 404 foreign/non-uuid, 503 provider gate last); P10 signature chain re-verified (approve-gated download `403` → real 62,836-byte PDF → signed 63,460-byte PDF with the drawn 1×1 image XObject); P16 explanation re-verified (classification + quote, deadline, risk caveat, next step)
- ✅ P8 draft/review/approval E2E PASS 2026-09-25 (acknowledgement enforced, draft released, gated download `403 not_approved` before → `200` after; API hash-binding `400`/`201`); idempotent re-approval of unchanged content fixed (`c24090a`)
- ✅ P9 9-of-9 FMS 2025 mappings verified 2026-09-25 (each mapping asserted against its own template bytes; all 9 generate a real `%PDF-`)
- ✅ P11 live send E2E PASS 2026-09-25 (running app + real UI + live STARTTLS/AUTH SMTP; `SENT` with message id; duplicate transmitted nothing; confirmed resend transmitted once); send-record wiring defect found and fixed (`4f3680c`)
- ✅ P12–P17 re-verified 2026-09-25 in one authenticated session: all five home module entries create the right module; task selectors (Agentur 4 / Jobcenter 3), tax-year selector (2025 selectable, 2026 present but disabled), document-kind correction (3 controls), and Kündigung generation all render and persist; `/de/vertraege` (P17) 200
- ✅ P14 Kündigung chain re-verified 2026-09-25 (letter `404` before generation, `403 not_approved` before approval, real `%PDF-` after; text carries the customer's wording and "zum nächstmöglichen Zeitpunkt" — no invented notice period); P15 tax year 2025 persisted as a confirmed case fact with 2026 present-but-disabled; P17 contract→case link re-verified 2026-09-25 (audited `case_created`/`contract_linked`/`facts_added`, facts confirmed only for a `confirmed` contract, unconfirmed for `needs_review`)
- ✅ Office Supabase clients accept `NEXT_PUBLIC_SUPABASE_ANON_KEY` (documented primary) — previously required only `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, silently degrading office surfaces to the preview repository (`503`)
- ✅ Office case create no longer writes `cases.status` explicitly (DB default `NEW`); the write required an insert grant P5 deliberately withheld (`403 permission denied`)
- Next: apply owner-side migrations to production, then production E2E acceptance

### ChatGPT

- Verify worker claims against GitHub/CI
- Maintain task decomposition and agent assignment
- Update this checklist from worker results
- Start the next implementation phase only after the previous phase is accepted

## Worker handoff

Workers should return:

```text
CHECKLIST_DELTA:
- completed:
- remaining:
- blockers:
- next:
```

Only verified completed items receive ✅.
