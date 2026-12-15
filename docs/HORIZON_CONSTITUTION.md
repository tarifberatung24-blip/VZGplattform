> LEGACY COMPATIBILITY INPUT — retained at this path only because `scripts/horizon-context.mjs` extracts its historical phase sections. Do not follow its approval, status, phase, hosting, or review-baseline statements as current facts. Current operational sources: the running code, `AGENTS.md`, `docs/REPO_MAP.md`, `.github/copilot-instructions.md`, and `CLAUDE.md`.

# HORIZON by VZG — Product Constitution & Architecture Rules

**Document type:** Legacy product and architecture snapshot (context-loader compatibility only)  
**Status:** `APPROVED — ACTIVE PRODUCT CONSTITUTION`  
**Owner:** Tarifberater24 / VZG CONSULT  
**Product:** HORIZON by VZG  
**Codebase:** `tarifberatung24-blip/Horizon-Platform` (legacy internal package/Fly app identifier: `vzgplattform`)  
**Review baseline:** none; verify the current `main` and implementation before relying on any statement  
**Approved date:** 2026-12-07  
**Legal-source check:** 2026-12-07; every legal rule must be revalidated against the official source and effective date before production use.

> This document defines what HORIZON is becoming and the product and architecture rules that every contributor and AI coding agent must preserve. It does not claim that every target capability is already implemented, does not replace legal advice, and does not authorize production changes by itself.

---

## 0. Authority, interpretation, and status vocabulary

### 0.1 Product authority

This Constitution is the single authoritative source for HORIZON's product identity, north-star outcomes, workspace boundaries, non-negotiable product invariants, and long-term architecture direction.

It sits above module plans, feature prompts, temporary implementation notes, generated agent plans, and individual code comments **for product intent and architecture invariants**. It does not override applicable law, security requirements, repository-specific execution safeguards, or explicit access-control contracts.

When documents or instructions conflict:

1. Applicable law, regulatory requirements, privacy obligations, and security controls take precedence.
2. The latest explicit written decision from the product owner may amend product direction, but an amendment to a `PRODUCT INVARIANT` must be reflected in this Constitution before implementation proceeds.
3. This Constitution governs product intent, shared architecture, and non-negotiable product behavior.
4. `AGENTS.md` governs repository-wide AI-agent behavior, Git workflow, and engineering guardrails.
5. Domain specifications, API contracts, schemas, and tests govern their detailed implementation within the boundaries above.
6. If a conflict remains, the agent must report it and ask for a decision. It must not silently choose the easier implementation or remove a capability.

No ordinary feature request, refactor, dependency upgrade, code-generation step, or AI optimization authorizes removal, weakening, hiding, or replacement of a core product capability or invariant.

### 0.2 Required status vocabulary

Every meaningful capability, integration, and compliance workflow must be described using one of these labels:

- **`PRODUCT INVARIANT`** — a permanent product or architecture rule. It is not a statement that the rule is already fully implemented.
- **`IMPLEMENTED`** — the capability exists and its defined acceptance criteria have been verified with current evidence. Code presence alone is insufficient.
- **`PARTIAL`** — some of the capability works, but one or more required journeys, security controls, integrations, or acceptance criteria remain incomplete.
- **`PLANNED`** — approved product direction that has not yet been implemented.
- **`BLOCKED`** — work cannot safely or honestly progress until a named dependency, decision, credential, legal assessment, partner contract, or infrastructure condition is resolved.

A capability may be both a `PRODUCT INVARIANT` and `PARTIAL` in implementation. Example: the multilingual bridge is a product invariant; its platform-wide implementation may still be partial.

Use evidence-based completion reports. Never convert `PLANNED`, `PARTIAL`, or `BLOCKED` into `IMPLEMENTED` because a UI, mock, schema draft, or documentation page exists.

---

## 1. Overall identity — HORIZON SaaS OS

### 1.1 What HORIZON is

**HORIZON by VZG is a unified SaaS operating system for life, administration, and business in Germany.** It helps people and organizations understand their obligations, organize their evidence, manage cases and deadlines, communicate across language barriers, optimize recurring costs, and prepare controlled next steps.

Germany is the first operating market. The architecture must support later expansion into other EU markets through localized legal rules, language packs, partner adapters, and jurisdiction-aware workflows—not by copying the German product into unrelated applications.

HORIZON is not a collection of disconnected mini-applications, a generic chatbot, a form directory, or a replacement for government authorities, employers' statutory responsibilities, licensed professionals, payroll/ERP systems, or regulated service providers.

### 1.2 Canonical identity

These names are distinct and must never be treated as interchangeable:

| Concept | Canonical name |
|---|---|
| Legal entity | `Tarifberater24` |
| Expert brand | `VZG CONSULT` |
| Customer product | `HORIZON by VZG` |
| Codebase | `tarifberatung24-blip/Horizon-Platform` (legacy package/Fly app identifier: `vzgplattform`) |

### 1.3 One product, two isolated workspaces

HORIZON has two primary customer workspaces built on one shared platform foundation:

1. **Personal Workspace (B2C)** — for individuals and households living in Germany.
2. **Business Workspace (B2B)** — for German employers, Personaldienstleister, staffing agencies, and their authorized teams.

Both workspaces use the same product identity and shared technical capabilities: authentication, document intake and evidence handling, case management, deadlines, workflow orchestration, AI routing, language services, audit events, notifications, and approval mechanisms.

**Shared infrastructure does not mean shared access to data.** Personal and business contexts must remain strictly isolated through explicit workspace context, ownership, tenant scoping, server-side authorization, database Row Level Security, and private storage rules. A user who belongs to a company must not gain access to the company's data merely because they have a personal account; personal documents must never become visible to an employer or staffing agency by default.

### 1.4 Product lifecycle

HORIZON follows the strategic direction:

```text
CONTROL → OPTIMIZE → CAPITAL
```

- **Stage 1 — CONTROL:** personal and business records, documents, cases, deadlines, evidence, and controlled actions.
- **Stage 2 — OPTIMIZE:** evidence-based contract and cost optimization, workforce process efficiency, approved partner workflows, and measurable outcomes.
- **Stage 3 — CAPITAL:** a separate later-stage financial analysis and long-term capital-planning layer. It remains preserved but is not a reason to weaken or delay the core Control and Optimize work.

The `CAPITAL` stage is not a cryptocurrency product and must not imply regulated investment advice, portfolio execution, custody, or licensed investment activity without a separate approved legal and product model.

### 1.5 The common product promise

Every meaningful workflow follows the same user-controlled loop:

```text
CAPTURE → UNDERSTAND → VERIFY → EXPLAIN → PREPARE → HUMAN REVIEW → APPROVE → EXECUTE → TRACK OUTCOME
```

The system must show what is known, what is inferred, what is missing, what is awaiting confirmation, who approved an action, and what happened afterward.

---

## 2. Shared workspace architecture

### 2.1 Shared domain capabilities

The product must reuse shared domain capabilities rather than creating duplicate subsystems for each business module:

- Identity, authentication, user profile, organization membership, and workspace context.
- Document intake, private storage, extraction, page-level evidence, provenance, and retention controls.
- Canonical case lifecycle, tasks, deadlines, reminders, correspondence, drafts, review, and approvals.
- Provider-agnostic AI gateway and task-aware model routing.
- Dynamic language bridge, translation memory where appropriate, and preservation of source documents.
- Notifications, audit events, workflow execution, idempotency, retries, and observability.
- Connector registry and controlled integrations with external partners and systems.

A domain module may own its business rules and UI, but it must integrate with the shared capabilities through explicit contracts. It must not create a second user system, document store, case engine, AI execution pipeline, or approval engine without an approved architecture decision.

### 2.2 Workspace context and isolation

**`PRODUCT INVARIANT`** — every request, record, file, event, AI context, and action must have an explicit and verifiable security scope.

- Personal records are scoped to the authenticated user/household relationship and the applicable owner-controlled case.
- Business records are scoped to the canonical organization and the authorized organization membership/role.
- Workspace switching is explicit. Never infer that a personal record should be attached to a business workspace or vice versa.
- Enforce authorization in server-side code and the database. UI hiding is not authorization.
- Every Storage object must be private by default and have an ownership/tenant path and policy consistent with its record.
- Cross-user, cross-organization, cross-workspace, and role-escalation negative tests are release requirements.
- AI context retrieval must apply the same scope before any document or case content is sent to a model.

### 2.3 Canonical records and extension rules

The current repository uses `organizations` and `organization_members` for business tenancy and `public.cases` as the canonical owner-scoped case model. Agents must inspect the current schema and tests before extending these models.

For Business Workspace evolution, the organization model must support both:

- a direct employer with one or more branches/locations; and
- a Personaldienstleister with multiple branches (`Niederlassungen`), client enterprises (`Entleiher`), deployment sites (`Einsatzorte`), workers, and assignments (`Überlassungen`).

`org_id` in product language must resolve to the canonical `organizations.id` tenant identifier unless an approved migration explicitly changes that contract. Branches, client enterprises, sites, and assignments are subordinate domain entities or externally referenced counterparties; they must not accidentally become competing root tenant systems.

A staffing agency's client enterprise (`Entleiher`) is not automatically a tenant member. Access and data-sharing rights must be explicit, contractually scoped, and tested. A direct employer's own organization remains the tenant root for its workspace.

Do not treat the current `ManagerPeople` or case-based worker view as proof that a full employee HRIS master record exists. Do not equate an onboarding case with a legal employment contract or AÜG assignment.

### 2.4 One workspace experience

B2C and B2B must use a consistent HORIZON workspace experience, navigation language, evidence presentation, notification patterns, and approval interaction. Domain-specific workflows may have different screens, role matrices, and branding details, but they must remain recognizable parts of one product.

Do not hide or cut a core module merely to simplify a dashboard. If a module is not ready, show its truthful state and next dependency rather than a misleading empty shell or a silently removed feature.

---

## 3. B2C Core — Personal Workspace

### 3.1 Target customer and value proposition

The Personal Workspace serves individuals and households living in Germany, particularly people who face language, administrative, document, contractual, or financial complexity.

The primary value proposition is:

**One trusted place to understand German paperwork, keep personal documents and contracts organized, never miss important deadlines, manage administrative cases, and make informed decisions about recurring household costs—in the user's own language.**

The daily-use hook is not a generic AI chat. It is the personal document center and the understandable explanation of `Behördenpost`, linked to deadlines, cases, contracts, and next actions.

### 3.2 Required end-to-end journey

The target primary journey is:

```text
REGISTRATION
  → PERSONAL PROFILE
  → DOCUMENT / CONTRACT INTAKE OR APPROVED CONNECTION
  → AI EXTRACTION AND EXPLANATION IN THE USER'S LANGUAGE
  → USER CONFIRMATION OF MATERIAL FACTS
  → ONE PERSONAL DASHBOARD
  → DEADLINES + ADMINISTRATIVE CASES + CONTRACTS + OPTIMIZATION OPPORTUNITIES
  → PREPARE ACTION
  → HUMAN REVIEW AND USER APPROVAL
  → AUTHORIZED EXECUTION
  → STATUS AND OUTCOME TRACKING
```

This is the product's coherent end-to-end journey. Entry points may differ, but each module must connect back to the same personal workspace, document/evidence model, case context, and activity history. Do not create isolated mini-applications that require users to re-upload the same documents or re-enter the same verified facts.

### 3.3 Personal Workspace core modules

The following modules define the B2C product scope. Their implementation status is maintained separately in the Build Ledger and route map.

1. **Personal Identity & Profile** — language preferences, contact data, household context where supplied, and user-controlled consent/preferences.
2. **Personal Document Center** — secure upload and organization of letters, contracts, notices, proofs, and supported files; OCR/extraction with source-page evidence and confirmation states.
3. **Behördenpost & Language Bridge** — original German authority correspondence remains preserved; the user receives a clear explanation and translation in their selected language, including deadlines, requested evidence, and next steps.
4. **Personal Case Workspace** — one place for each administrative or contractual matter, its facts, evidence, tasks, messages, drafts, approvals, and outcome.
5. **Deadlines & Life Admin** — important dates, response periods, contract notice periods, renewal dates, reminders, and task status, all linked to their source evidence where available.
6. **Contracts & Household Costs** — provider, tariff/product, cost, start/end dates, notice period, price-guarantee period, renewal date, documents, and confirmed/missing facts.
7. **Administrative Service Center** — guided preparation for supported German workflows, including the applicable benefits, Finanzamt, tax, registration, and correspondence use cases.
8. **Optimize & Partner Offers** — transparent, evidence-based comparison or referral for approved energy, gas, telecom, insurance, banking, and other recurring-cost categories.
9. **Personal Activity & Approval Center** — what HORIZON prepared, what needs user input, what the user approved, what was sent or handed to a partner, and the returned status.
10. **Household / Family Management** — a planned Premium capability with explicit delegated access, role boundaries, and separate personal data controls.

No module may make an official filing, send a legally significant communication, sign a contract, change a tariff, place an order, or make a payment without the required user authorization and confirmation of the destination and payload.

### 3.4 B2C monetization principles

The intended commercial model is hybrid:

- **Free:** personal profile, basic document storage, contract overview, and basic optimization signals. Exact storage quotas, usage limits, and terms are separate commercial decisions and must not be invented by an agent.
- **Partner/broker commissions:** HORIZON may earn disclosed compensation from approved partner or brokerage journeys in energy, gas, telecom, insurance, and financial-product categories. The intended customer proposition is no additional HORIZON service fee for that partner-mediated optimization; this does not mean a product itself is free or that a saving is guaranteed.
- **B2C Premium:** expanded AI-assisted administrative workflows, tax/Finanzamt assistance, larger or unlimited archive subject to the approved plan, and household/family management.

Premium prices, quotas, cancellation terms, partner eligibility, brokerage scope, and product disclosures require explicit owner approval. Do not invent savings, commissions, premiums, guaranteed approvals, or partner availability.

Affiliate and broker revenue is subordinate to the user's real outcome. Only show an active partner offer when the partner relationship, required permissions, product eligibility, and real destination/link are configured and verified. Disclose compensation and sponsored placement clearly.

---

## 4. B2B Extensions — Business Workspace and EU-Workforce Welcome Desk

### 4.1 Primary customer and go-to-market focus

The first B2B pilot segment is regional German `Zeitarbeitsfirmen` / `Personaldienstleister` operating under the Arbeitnehmerüberlassungsgesetz (`AÜG`), initially characterized by:

- 1–15 branches (`Niederlassungen`);
- 50–600 employed or deployed workers;
- activity in logistics/warehousing and transport, manufacturing/industry, construction/trades, hospitality/gastronomy, and building cleaning.

The secondary segment is direct German SMEs (`Mittelstand`) hiring international workers directly.

The initial commercial offer hypothesis is:

- `€179` Compliance Pre-Check;
- `€990` Pilot.

These are owner-defined commercial targets for validation, not proof of an active price list, signed customer contract, live billing, or guaranteed compliance outcome. Scope, VAT treatment, deliverables, liability allocation, and terms must be approved before public sale.

### 4.2 Product positioning

EU-Workforce Welcome Desk is a multilingual Day-1 readiness and compliance-evidence bridge that connects an employer or staffing agency, its branches and client sites, and a worker.

It complements existing ATS, HR, payroll, ERP, and scheduling products such as `zvoove`; it does not replace them. The system should reduce repeated data entry, language friction, missing documents, missed deadlines, and fragmented onboarding evidence while keeping the employer's authorized people in control.

Do not claim a `zvoove`, ATS, payroll, or ERP integration until an official API contract, permitted authentication, credentials, sandbox or controlled test environment, mapping, error handling, and end-to-end test have been verified. A public product page or a vendor integration logo is not proof of API access.

### 4.3 Core B2B organizational structure

The target domain model must be able to represent:

```text
CUSTOMER ORGANIZATION (canonical tenant / organizations.id)
  ├── BRANCHES / NIEDERLASSUNGEN
  ├── AUTHORIZED USERS AND ROLE MEMBERSHIPS
  ├── CLIENT ENTERPRISES / ENTLEIHER (where applicable)
  │     └── DEPLOYMENT SITES / EINSATZORTE
  ├── CANDIDATES
  ├── WORKERS / EMPLOYMENT RELATIONSHIPS
  ├── ASSIGNMENTS / ÜBERLASSUNGEN (AÜG, where applicable)
  └── CASES, DOCUMENTS, CHECKLISTS, DEADLINES, APPROVALS, AUDIT EVENTS
```

This is a target domain relationship, not an instruction to create all tables immediately. Reuse the repository's existing canonical tenant and case models. Add only the missing domain entities through explicit, migration-backed contracts and tenant-isolation tests.

The system must keep these concepts separate:

- candidate pipeline record;
- worker/person record;
- employment relationship with the employer;
- AÜG assignment to an `Entleiher`;
- branch (`Niederlassung`);
- deployment site (`Einsatzort`);
- onboarding case and its evidence.

They may link to one another, but they are not interchangeable records.

### 4.4 Welcome Desk journey

The target end-to-end journey is:

```text
ORGANIZATION / BRANCH SETUP
  → ROLE AND ACCESS CONFIGURATION
  → CANDIDATE INTAKE
  → HUMAN-LED HIRING DECISION
  → WORKER / EMPLOYMENT CASE CREATION
  → IDENTITY AND WORK-AUTHORIZATION EVIDENCE REVIEW
  → GERMAN EMPLOYMENT TERMS / NACHWG DELIVERY
  → SECTOR-SPECIFIC §2a SCHWARZARBG NOTICE
  → AÜG ASSIGNMENT CHECKS (IF APPLICABLE)
  → MULTILINGUAL WORKER CHECKLIST AND EXPLANATIONS
  → HUMAN APPROVAL OF DAY-1 READINESS
  → DAY-1 READY
  → ONGOING DEADLINES, DOCUMENTS, COMMUNICATION AND AUDIT
```

The worker receives understandable guidance in their selected language. The employer's official legal documents remain in their original German form unless a legally approved bilingual document is intentionally produced. A translation is never silently treated as a legally authoritative replacement for the German original.

### 4.5 Worker language targets

The initial language bridge must support German (`DE`) as the canonical employer/legal language and worker-facing language packs for:

- Romanian (`RO`)
- Bulgarian (`BG`)
- Polish (`PL`)
- Ukrainian (`UK` / `UA`, normalized to one canonical locale code in implementation)
- English (`EN`)

Additional languages may be added through the same localization and quality contract. Agents must not add language support only in a visible selector; UI strings, notices, checklist content, validation messages, worker explanations, fallback behavior, and relevant tests must be covered together.

---

## 5. Workforce compliance and legal operating boundaries

### 5.1 Product promise and legal responsibility

HORIZON provides evidence organization, rule-based checks, deadline tracking, multilingual explanations, workflow controls, and an auditable readiness process. It does not become the employer, staffing agency, immigration authority, customs authority, lawyer, tax adviser, or regulator.

HORIZON may state that a workflow is **documented as complete against a versioned checklist**. It must not guarantee legal compliance, work authorization, the validity of an employment relationship, or an inspection outcome. The employer / licensed staffing provider retains its statutory obligations and final responsibility; legal conclusions requiring professional judgment must be escalated to a qualified person.

### 5.2 Day-1 Ready is a controlled status

A worker may be marked `DAY_1_READY` only after all applicable required checks are complete, evidence has been reviewed by an authorized human, no unresolved blocking condition remains, and the required manager/employer approval is recorded.

The workflow must distinguish at least:

- `NOT_READY` — one or more required items are missing, expired, contradictory, or unverified;
- `READY_FOR_HUMAN_REVIEW` — the required evidence is present but final human review/approval remains;
- `DAY_1_READY` — applicable checks and authorized approval are complete;
- `BLOCKED_LEGAL_REVIEW` — the case requires legal/immigration/payroll or other qualified review.

AI extraction or a green UI indicator is not evidence that a legal condition has been met. A human override, where legally permissible, must include the authorized actor, reason, timestamp, affected control, and audit event. A software override must never authorize work that applicable law prohibits.

### 5.3 Identity and right-to-work verification

The system must support a documented, human-reviewed check of identity and the person's current right to perform the specific proposed work in Germany.

- For EU citizens, apply the relevant EU free-movement position and verify identity; do not demand a third-country work permit where not required.
- For third-country nationals, inspect the actual residence title, supplementary sheet, conditions, validity dates, employer/role restrictions, and other relevant evidence. A document title alone is insufficient.
- For the Western Balkans Regulation, use the relevant § 26(2) BeschV route and record the required official BA approval/visa/residence evidence applicable to the person's stage. Do not treat nationality or an application receipt as work authorization.
- A job-search `Chancenkarte` under § 20a AufenthG is not unrestricted full-time work authorization: the statutory search-card entitlement is generally limited to an average of 20 hours of employment per week and specified trial employment. A different residence title or qualifying follow-on status may be required for regular full-time employment.
- Record what was reviewed, by whom, when, the verified result, expiry/reminder date, and any restrictions relevant to the specific assignment. Minimize storage of full identity-document copies; retain them only where a documented lawful purpose, necessity, access model, and retention period support it.

AI may extract fields and identify missing or inconsistent data. Only an authorized human or competent authority can confirm the legal work-authorization result.

### 5.4 § 2 NachwG — essential employment conditions

HORIZON must support the employer's delivery and evidence workflow for the essential terms required by § 2 `Nachweisgesetz (NachwG)`.

The workflow must:

- prepare the required essential terms from verified employer/contract inputs;
- preserve the canonical German record and its version;
- check the applicable statutory delivery deadlines and required contents against a versioned legal rule set;
- record delivery, recipient, time, document version, and receipt evidence;
- provide a clearly labelled worker-language explanation or translation without replacing the German legal original;
- capture a human review/approval before the employer issues the legal record.

**Format rule:** § 2(1) NachwG permits the specified electronic text-form delivery route only under its statutory conditions. That route does not apply to workers in the sectors listed in § 2a(1) SchwarzArbG; the electronic route is excluded for those sectors and the required record must be issued in the applicable signed paper form. The product must therefore select the legally applicable format from the sector and current law, not assume every worker can receive the statutory record digitally.

Where paper form is required, the system must generate/retain the approved print-ready German document and capture human-confirmed evidence of signing and handover. The translation is explanatory and must be clearly marked as such.

### 5.5 § 2a SchwarzArbG — ID-carry notice

For activities in a sector listed in § 2a(1) `Schwarzarbeitsbekämpfungsgesetz (SchwarzArbG)`, the worker must carry the legally recognized identity document and present it to the customs authorities on request.

Under § 2a(2), the employer must verifiably provide each worker with a written notice of this duty before the work/service, retain the notice for the duration of the relevant work/service, and produce it on request during inspections.

HORIZON must:

- identify whether the current sector/activity falls within the current statutory list;
- generate the approved notice in German and an explanatory worker-language version;
- record verifiable written provision, the exact version, date, recipient, and employer-side retention;
- allow evidence of acknowledgement/receipt as an additional control where the employer requires it, while not misdescribing an employee signature as a statutory element if the law only requires verifiable written provision by the employer.

The sector list must be loaded from and checked against the current official statute. The user's initial pilot sectors are not a substitute for the full statutory list.

### 5.6 AÜG — assignments, equal treatment, and maximum duration

For AÜG staffing workflows, HORIZON must keep an auditable assignment record separate from the worker record and employment contract. The record must support at least:

- the staffing employer (`Verleiher`);
- the client enterprise (`Entleiher`);
- the specific worker and the assignment/contract reference;
- the deployment site (`Einsatzort`) and actual work activity;
- assignment start/end, interruption periods, prior assignments to the same `Entleiher`, and responsible approver;
- applicable collective agreement (`Tarifvertrag`), works/service agreement where relevant, sector, pay basis, and source evidence;
- reminders and escalation for equal-treatment/pay and maximum-duration review points.

**18-month maximum duration:** § 1(1b) AÜG sets 18 consecutive months for the same temporary agency worker at the same `Entleiher` as the default maximum. Relevant prior assignments must be counted where statutory continuity rules apply, including prior assignments separated by no more than three months. Statutory collective-agreement and works-agreement exceptions may establish a different period, including defined cases up to 24 months. HORIZON must not hard-code 18 months as an unconditional universal limit or allow an extension without evidence of the applicable legal basis and human review.

**Equal treatment / equal pay:** § 8 AÜG establishes the equal-treatment principle. A valid collective-agreement derogation may permit a different pay arrangement for the first nine months; a longer derogation is possible only under the statutory conditions, including a staged approach and reaching the agreed equivalent level no later than 15 months. The platform must record the applicable tariff basis and dates and surface review deadlines. It must not simplify this to “equal pay always starts after nine months.”

**Construction restriction:** § 1b AÜG generally prohibits certain employee leasing into construction businesses for work normally performed by manual workers, subject to defined exceptions. Construction is therefore a restricted AÜG pilot vertical. Do not activate construction staffing workflows by default; require a documented, case-specific legal review of the applicable exception before treating an assignment as eligible.

These rules must be maintained as versioned, source-linked compliance rules with effective dates. AI must never make the final AÜG legal determination.

### 5.7 GDPR and special-category data

**Data protection is a product invariant, not a checkbox.** The system must enforce purpose limitation, data minimization, access control, data accuracy, storage limitation, integrity/confidentiality, retention/deletion rules, and documented accountability.

- Determine and document the appropriate Article 6 lawful basis for each processing purpose.
- Where special-category personal data under GDPR Article 9 is actually processed, identify and document the applicable Article 9(2) condition before processing.
- Do **not** make blanket explicit consent the default legal basis for all worker onboarding or identity/work-permission checks. Explicit consent is appropriate only where it is genuinely voluntary, specific, informed, unambiguous, demonstrable, withdrawable, and suitable for the processing context. In an employment relationship, power imbalance can make consent invalid; refusal or withdrawal must not create unlawful detriment.
- Do not request health, biometric, religion, trade-union, or other special-category evidence by default. Apply additional access, minimization, retention, and audit safeguards where a lawful purpose requires it.
- A worker's consent to one purpose is not consent to unrelated model training, marketing, analytics, or another customer's processing.
- Customer data must not be used to train shared models without a separate valid legal basis, transparent purpose, and explicit product-owner approval.

A consent record must identify the purpose, data categories, controller/recipient, notice version, language, timestamp, collection method, withdrawal status, and resulting processing restrictions. Consent is not a substitute for determining the correct lawful basis.

### 5.8 EU AI Act and human decision authority

Recruitment, candidate selection, employment, worker management, task allocation, and worker monitoring are regulated AI contexts. Under the EU AI Act, applicable classification and obligations depend on the system's intended purpose and use. Employment/recruitment systems listed in Annex III may be high-risk; the current consolidated Regulation (EU) 2024/1689 must be used for legal assessment and applicability dates.

**HORIZON applies a stricter product rule than the minimum legal baseline:**

- Zero automated candidate rejection.
- Zero automated candidate ranking, scoring, or suitability ordering.
- Zero automatic progression or regression of a candidate's hiring stage based on model output.
- Zero AI-only employment, assignment, dismissal, pay, or access-to-work decisions.
- No emotion recognition, personality inference, or sensitive-trait inference for hiring or workforce management.

Permitted AI assistance may include translation, OCR, structured extraction, source-linked summaries, missing-document detection, checklist explanation, and draft preparation. Every material statement must be traceable to evidence or visibly labelled as a model-generated suggestion/assumption.

A qualified human must be able to understand the output and limitations, reject or correct it, disregard it, stop the workflow, and record the final decision. Approval must be meaningful—not a one-click rubber stamp. The responsible employer or authorized staffing professional owns the final decision.

Before enabling an AI feature that could fall within a high-risk use case, require a documented classification, provider/deployer responsibility assessment, risk management, data governance, instructions, logging, human-oversight design, monitoring, and any applicable conformity/registration/impact obligations. Do not represent a feature as AI Act compliant merely because a human approval button exists.

---

## 6. Dynamic real-time language bridge and canonical documents

### 6.1 Language as a platform capability

The language bridge is a shared capability across Personal Workspace and Business Workspace, not a provider-specific helper embedded in one module.

Users and workers should be able to understand information, interact with workflows, receive explanations, and prepare responses in their selected language. The bridge must support the current product locales and the approved language targets in Section 4.5.

### 6.2 Canonical German source preservation

**`PRODUCT INVARIANT`** — the original German legal/official document is canonical whenever it is the source document issued by a German employer, authority, institution, or contractual counterparty.

- Never overwrite, normalize away, or replace the original source file with a translation.
- Preserve the original bytes, file identity, cryptographic hash where supported, received/issued time, source, version, and page-level evidence.
- Store each translation/explanation as a separately identified derivative linked to the source version.
- Record the target language, creation time, model/provider where appropriate, prompt/translation version, and whether a human reviewed it.
- Label translations as explanatory unless the document has been intentionally created and legally reviewed as an authoritative bilingual document.
- Preserve legal names, amounts, dates, reference numbers, statutory citations, and relevant formatting. Flag low confidence, ambiguity, OCR uncertainty, and conflicting source facts.
- The user must be able to return from a translation or summary to the exact German source passage/page.

### 6.3 Interaction behavior

The preferred experience is dynamic and near-real-time for user-facing messages and conversation, with clear indication when translation is pending or unavailable. It must degrade gracefully to the original message rather than inventing a translation or blocking access to the source.

High-impact legal or financial content must include source evidence and a review path. A machine translation is not an official certified translation and must not be labelled as one.

---

## 7. Provider-agnostic AI architecture

### 7.1 Canonical provider configuration

**`PRODUCT INVARIANT`** — HORIZON must remain provider-agnostic and must not be architecturally locked to one AI vendor.

The canonical active-provider configuration contract is:

```text
AI_BASE_URL
AI_API_KEY
AI_MODEL
```

These values identify the active endpoint, server-side credential, and model. The implementation may also maintain provider profiles, a protocol/adapter identifier, routing policies, fallback settings, capability declarations, and encrypted credentials where multi-provider operation requires them. The three canonical values must remain the stable common interface for an active endpoint.

### 7.2 Adapter and routing rules

- Keep provider-specific SDKs and request/response formats behind adapters. A provider with a non-OpenAI protocol must use an explicit adapter; do not pretend every endpoint is OpenAI-compatible.
- Domain modules call the HORIZON AI gateway, not vendor SDKs directly.
- Route by task, capability, privacy classification, quality, latency, cost budget, availability, and configured policy—not by scattered hard-coded vendor checks.
- Support local/self-hosted and hosted providers where their protocol and operational requirements are met.
- Provider changes must not require domain feature rewrites or changes to stored business records.
- Failover must be explicit, bounded, observable, and privacy-aware. Never silently send a document to a cloud provider when the applicable policy requires local processing.
- Provider/model, prompt/version, and relevant provenance metadata must be recorded without logging secrets or unnecessary customer content.
- Keys remain server-side or in an approved encrypted credential vault. They must never be exposed to browser code, logs, URLs, source maps, or Git.
- Retain compatibility with existing repository provider settings while migrating to the canonical contract. Do not break working AI flows in a “cleanup” that only renames environment variables.

### 7.3 AI output trust model

AI output is a proposal, not a verified fact or legal decision. Each material extracted fact or recommendation must have a clear state, such as `AI_PROPOSED`, `HUMAN_CONFIRMED`, `CONFLICT`, `REJECTED`, or `NEEDS_EXTERNAL_VERIFICATION`, and link to source evidence where applicable.

Deterministic calculations must remain deterministic code. Models must not invent deadlines, entitlements, prices, savings, legal rules, or official statuses.

---

## 8. Human-in-the-loop, approvals, and external actions

The following actions always require the appropriate authenticated human approval and server-side authorization:

- sending official correspondence or documents;
- submitting applications, objections, claims, or declarations;
- signing or accepting contracts;
- changing, cancelling, or ordering tariffs, insurance, financial products, or partner services;
- payments or financial transfers;
- employment, candidate, or worker decisions;
- changing a worker's Day-1 readiness or AÜG assignment status where a human determination is required;
- sharing documents with an employer, client enterprise, authority, or external provider.

The approval record must bind to the exact action and payload (or immutable payload hash), actor, scope, timestamp, notice/context presented, and outcome. Changes to the payload after approval invalidate that approval and require review again.

Automated internal reminders, deterministic deadline calculations, status synchronization from a trusted integration, and bounded technical retries may run without case-by-case user approval only when previously authorized, reversible where possible, and fully auditable. They must not be confused with legally significant external actions.

---

## 9. Product completeness and production infrastructure gate

**`PRODUCT INVARIANT`** — HORIZON must not migrate to a new paid production infrastructure baseline, materially upscale paid infrastructure, or take on new recurring paid infrastructure commitments for a release until the complete agreed release scope is verified end to end.

“100% complete” means every acceptance criterion in that release scope is met—not merely that the UI renders or the build passes. At minimum, the release must pass:

- primary user journeys from registration/entry through the final tracked outcome;
- authentication, authorization, workspace isolation, RLS, and private-storage tests;
- error, retry, duplicate-submission, interruption, recovery, and idempotency tests;
- desktop/mobile responsive and accessibility checks;
- all supported languages and translation fallback checks;
- document source preservation, extraction accuracy boundaries, and evidence traceability;
- human approval and external-action safety tests;
- privacy, retention, deletion, and audit checks appropriate to the data;
- integration smoke tests against a controlled sandbox or verified mock contract;
- monitoring, backup/recovery, operational runbook, and cost/latency budgets;
- CI, typecheck, lint, test, architecture, localization, and production build gates.

This rule does not retroactively shut down or misdescribe infrastructure already used by the current product. The current production application runs on Fly.io (app `vzgplatform`, region `fra`) at `https://horizon-platform.de`; deployment from `main` is manual via `.github/workflows/fly-deploy.yml`. Existing runtime facts must be verified against `fly.toml`, the workflow, and the deployed health endpoint. Any move, upgrade, new paid service, or new production commitment must be separately justified and approved after the relevant release scope passes its gates.

Do not hide an incomplete journey behind a “100%” score. Report each acceptance criterion and the evidence that proves it.

---

## 10. Product integrity and anti-regression rules for AI agents

Every coding agent must preserve the following:

1. Read this Constitution before proposing, planning, or editing HORIZON product code.
2. Inspect the live repository structure, module map, Build Ledger, route map, relevant domain contracts, and tests before changing a module.
3. Preserve working modules and all owner-approved core capabilities. Do not remove routes, fields, workflows, integrations, tests, or navigation merely because they are old, complex, difficult to test, or not used by the current task.
4. Never replace a complete workflow with a placeholder, static mock, demo-only state, or reduced subset and report the task as complete.
5. Do not create parallel user, tenant, document, case, AI, approval, or workflow engines.
6. Do not weaken authentication, RLS, Storage policies, tenant scoping, evidence provenance, consent, or human approval to make a feature work.
7. Do not create direct vendor dependencies in business-domain modules; use approved adapters and the shared connector/AI registry.
8. Do not fabricate integrations, vendor capabilities, legal checks, test results, customer data, prices, savings, or production state.
9. Do not use real customer/worker documents, CVs, messages, or secrets in external model prompts unless the data flow is explicitly authorized and compliant with the applicable policy.
10. Keep changes focused, add regression tests for the invariant being changed, and report exact files and checks.
11. If a task would remove or materially reduce a `PRODUCT INVARIANT`, stop and request explicit owner approval and a Constitution amendment.
12. Keep `IMPLEMENTED`, `PARTIAL`, `PLANNED`, and `BLOCKED` states evidence-based and current.

### 10.1 No feature cutting by refactor

A refactor may change internal structure, improve performance, or simplify code, but it must preserve externally observable product behavior and the full agreed capability set. Before replacing a module, identify its routes, callers, data contracts, permissions, integrations, user journey, tests, and migration/rollback path. A feature is not obsolete merely because it is not in the primary navigation.

### 10.2 No pretend completeness

A successful TypeScript check, build, unit test, screenshot, mock API, or static route response is not by itself end-to-end product completion. Report which level was verified: static, unit, integration, browser E2E, sandbox E2E, or production E2E. Do not claim production validation if production was not accessed under explicit authorization.

---

## 11. Legal-source governance and update process

Legal rules are maintained as versioned, source-linked configuration and workflows—not as undocumented assumptions embedded in prompts.

For every legal check, capture:

- jurisdiction and sector/scope;
- official source and exact section;
- source version / last verified date;
- effective-from and, where applicable, effective-until date;
- applicable exceptions and required evidence;
- whether the rule is deterministic, requires human review, or requires legal-professional review;
- the product behavior for missing or conflicting evidence.

Use official primary sources wherever possible. The following references were checked for this draft on 2026-12-07 and must be revalidated before production use:

- § 2 NachwG — <https://www.gesetze-im-internet.de/nachwg/__2.html>
- § 2a SchwarzArbG — <https://www.gesetze-im-internet.de/schwarzarbg_2004/__2a.html>
- § 1 AÜG — <https://www.gesetze-im-internet.de/a_g/__1.html>
- § 1b AÜG (construction restrictions) — <https://www.gesetze-im-internet.de/a_g/__1b.html>
- § 8 AÜG (equal treatment / pay) — <https://www.gesetze-im-internet.de/a_g/__8.html>
- § 26 BeschV (Western Balkans route) — <https://www.gesetze-im-internet.de/beschv_2013/__26.html>
- § 20a AufenthG (Chancenkarte) — <https://www.gesetze-im-internet.de/aufenthg_2004/__20a.html>
- Federal Employment Agency — Western Balkans Regulation — <https://www.arbeitsagentur.de/unternehmen/fachkraefte-ausland/westbalkanregelung>
- EU AI Act, Regulation (EU) 2024/1689, current consolidated text — <https://eur-lex.europa.eu/eli/reg/2024/1689>
- EDPB consent guidance (May 2026) — <https://www.edpb.europa.eu/system/files_en?file=2026-11%2Fedpb_guidelines-at-a-glance_consent-regulation_en.pdf>

The legal check for this draft identified several implementation-critical nuances:

- § 2 NachwG permits electronic text-form delivery under conditions, but excludes that route for the workers covered by § 2a(1) SchwarzArbG; those cases need the applicable signed paper process.
- § 2a(2) SchwarzArbG requires the employer to verifiably provide and retain the written ID-carry notice; it does not make a worker's signature a universal statutory prerequisite.
- AÜG's 18-month limit is the default and has statutory tariff/works-agreement exceptions. Equal-pay timing also has tariff-specific rules; it is not safely represented by a universal “equal pay only after nine months” rule.
- § 1b AÜG imposes a special prohibition/restriction on certain construction-sector employee leasing; construction must be handled as a restricted case, not an ordinary default workflow.
- A search `Chancenkarte` generally permits employment up to an average of 20 hours per week; it must not be treated as unrestricted full-time work authorization.
- GDPR Article 9 applies to special-category data. A blanket worker consent checkbox is not a substitute for establishing the appropriate lawful basis, especially given the potential employment power imbalance.
- The current consolidated AI Act text lists employment/recruitment use cases among Annex III high-risk areas and Article 14 describes human-oversight requirements. The consolidated Article 113 text checked for this draft states the Annex III high-risk rules in Chapter III, Sections 1–3 apply from 2 December 2027; applicability must be rechecked at implementation time.

Any material legal-source or interpretation change requires an updated rule record, legal review where appropriate, affected test updates, and an owner-visible change note. This Constitution is not a substitute for a lawyer's review of the specific staffing/employment model.

---

## 12. Architecture evolution and change control

The Constitution is intentionally stable. Implementation status and technical detail belong in module documents, ADRs, schemas, API contracts, and the Build Ledger.

A proposed change to this Constitution must include:

- the exact invariant or product statement to change;
- the business reason and user outcome;
- modules, routes, data models, legal boundaries, and integrations affected;
- security/privacy impact and tenant-boundary analysis;
- migration, compatibility, deprecation, and rollback plan where applicable;
- tests and acceptance criteria;
- explicit owner approval.

No AI agent may amend this document, weaken an invariant, or silently change the product roadmap as part of an unrelated task.

### 12.1 Related repository documents

These documents remain useful supporting references. They do not compete with this Constitution:

- `README.md` — repository/product introduction and setup.
- `AGENTS.md` — mandatory agent entry point and engineering rules.
- `docs/HORIZON_MASTER_MAP.md` — target system architecture and module map.
- `docs/HORIZON_OWNER_NORTH_STAR.md` — founder/product direction context.
- `docs/HORIZON_BUILD_LEDGER.md` — evidence-based implementation status.
- `docs/HORIZON_ROUTE_PRODUCT_MAP.md` and `docs/archive/FINAL_SITE_MAP.md` — route and navigation reality.
- `docs/HORIZON_AI_CONNECT.md` and `docs/AI_ORCHESTRATION.md` — AI provider and orchestration implementation details.
- `docs/WELCOME_DESK_BUILD_02_SAFETY_REQUIREMENTS.md` and the Welcome Desk module specifications — B2B domain and safety details.

When a supporting document becomes stale, update it as part of the relevant implementation task. Do not copy every implementation detail into this Constitution.

---

## 13. Owner decisions preserved by this draft

The following are recorded as owner-approved product direction from the decisions supplied on 2026-12-07:

- HORIZON is one Germany-first SaaS OS for life, administration, and business, with later EU expansion.
- The primary workspaces are Personal Workspace (B2C) and Business Workspace (B2B), with strict data isolation and shared platform capabilities.
- HORIZON Capital is Stage 3.
- B2C's daily-use hook is documents/Behördenpost, language explanation, deadlines, cases, and contracts in one personal workspace.
- B2C monetization is Free + disclosed broker/partner commissions + Premium; exact subscription pricing and quotas remain separate owner decisions.
- The primary B2B pilot segment is regional German Personaldienstleister / Zeitarbeitsfirmen under AÜG; direct SMEs are secondary.
- The initial commercial offer hypothesis is €179 Compliance Pre-Check and €990 Pilot; it is not represented as a live billing configuration.
- B2B organization hierarchy must support direct employers and staffing agencies with branches, Entleiher, Einsatzorte, workers, and assignments.
- Workforce priorities include logistics/transport, manufacturing, construction/trades, hospitality, and building cleaning, with construction-specific AÜG restrictions enforced.
- The required worker-language targets are RO, BG, PL, UK/UA, and EN, with German as the canonical legal-document language.
- Day-1 readiness is evidence-based and human-approved; there is no automated candidate rejection, ranking, or employment decision.
- AI routing must remain provider-agnostic under the canonical `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` contract.
- Product completeness must be demonstrated end to end before new paid production infrastructure commitments or migration.

**Legacy note:** this snapshot does not impose an approval or review gate. Follow the current owner instruction and `AGENTS.md`.