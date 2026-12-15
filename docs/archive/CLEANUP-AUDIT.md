> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# Одит за почистване преди SaaS OS UI редизайн

Одитът е събран read-only към 2026-12-05; последващото почистване е изпълнено в branch
`chore/repo-cleanup-audit`. Списъците на Knip по-долу са baseline-ът преди изтриването.
Статичните анализатори откриват кандидати; преди изтриване проверих достижимостта и тестовите импорти.

## Сигурни за триене

Изтрити са 39 UI компонента от Knip списъка: нямаха път от 206 Next.js route entry points или 263 тестови entry points в TypeScript import graph. Три допълнителни компонента са запазени, защото регресионни тестове ги четат като файлови фикстури: `components/finance/dashboard-workspace.tsx`, `components/finance/contract-center-workspace.tsx` и `components/marketing/product-opportunity-board.tsx`. Не са засегнати маршрути, файлове в `scripts/` или тестови файлове. Останалите кандидати са запазени, когато са server actions, бизнес/инфраструктурна логика, документация, PWA service worker или скриптове.

- Изпълнено: `pnpm dlx knip --reporter json`. Изходът е валиден JSON, командата връща exit code 1 заради намерените проблеми. Резултат: 66 файла, 375 неизползвани runtime експорта, 203 неизползвани type експорта и 8 зависимости. Пълният списък от Knip е по-долу.
- Премахнати са осемте потвърдени Knip зависимости: `@tanstack/react-table`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `react-resizable-panels`, `recharts`, `shadcn`, `vaul`. `@tanstack/react-table` и `recharts` се използваха само от изтритата chart група; за останалите нямаше source imports. Обновени са `pnpm-lock.yaml` с `pnpm install` и `package-lock.json`, за да останат двата проследявани lockfile-а синхронизирани.
- `messages/bg.json` и `messages/de.json`: премахнат е единственият неизползван ключ `documentsPage.notReady` и съответните стойности.
- `lib/admin/ui-copy.ts`: премахнати са 15 неизползвани ключа от BG/DE и експортирането на вътрешната константа `ADMIN_UI`. `lib/horizon/business-consultant/ui-copy.ts`: премахнати са 8 неизползвани ключа от всеки език. `reject` и `postpone` са запазени заради динамичното `copy[candidate]`.
- `pnpm i18n:unused` не потвърждава ключове за изтриване: изходът му е списък с динамични/индиректни ключове за ръчен преглед. Затова локализационните промени са направени само след отделна проверка на референциите в кода.
- Допълнителни Knip сигнали: бинарният файл `openssl` в теста `lib/horizon/send/smtp-transport.network.test.ts`; двата импорта `jsr` и `npm` в Deno функцията `supabase/functions/send-sms/index.ts` не са зависимости на root `package.json`.
- Графът е генериран на `2026-12-05T21:00:34.149Z`: 843 модула и 2 287 import връзки. 246 възела имат `inDegree: 0`; 167 са `page/layout/route` entry points, още 2 са Next.js `robots/sitemap`, а 77 остават извън тези entry points. Те не са доказано излишни модули и включват тестове, конфигурация и модули, използвани динамично или отвън.
- Част от графовите корени/Knip файловете са интерфейсни компоненти, които може да са достижими чрез Next.js, конфигурация или динамичен код. Следователно статичният граф и Knip не са самостоятелно основание за триене.
- Забележка за одита: `pnpm dlx` използва 25 временни пакета извън manifest-а на проекта.
- След почистването `pnpm map:build` обнови картата до 804 модула и 2 208 връзки. `pnpm harness` мина: typecheck и architecture check успешни; 261 test files passed, 1 skipped; 2 602 tests passed, 8 skipped. `pnpm i18n:verify` мина с 535 ключа, 424 source файла за hardcoded strings и 1 053 файла за copy lint.
- `pnpm build` беше опитан два пъти: паралелният опит завърши с exit 143, а последователният — exit 137 (`Killed`) по време на optimized production build. Няма build резултат; вероятната причина е ограничението на паметта в средата.

### Knip: файлове, маркирани като неизползвани

- `app/actions/office/cases.ts` · `components/brand/logo.tsx` · `components/business/business-profile-form.tsx` · `components/dashboard/ai-home-office-chat.tsx` · `components/dashboard/charts/contracts-chart.tsx`
- `components/dashboard/charts/contracts-table.tsx` · `components/dashboard/charts/index.ts` · `components/dashboard/charts/timeline-chart.tsx` · `components/dashboard/missing-information-interviewer.tsx` · `components/dashboard/quick-services.tsx`
- `components/dashboard/status-hero.tsx` · `components/dashboard/workplace-action-center.tsx` · `components/finance/contract-center-workspace.tsx` · `components/finance/dashboard-workspace.tsx` · `components/finance/document-explanation.tsx`
- `components/finance/document-facts-review.tsx` · `components/finance/kindergeld-navigator.tsx` · `components/finance/module-workspaces.tsx` · `components/finance/reminder-review.tsx` · `components/finance/response-draft-review.tsx`
- `components/horizon/horizon-home.tsx` · `components/horizon/module-info-dialog.tsx` · `components/marketing/data-flow-visual.tsx` · `components/marketing/financial-os-overview.tsx` · `components/marketing/hero.tsx`
- `components/marketing/layer0-orbit.tsx` · `components/marketing/legal-banner.tsx` · `components/marketing/line-shadow-text.tsx` · `components/marketing/opportunity-check.tsx` · `components/marketing/opportunity-demo.tsx`
- `components/marketing/product-opportunity-board.tsx` · `components/marketing/public-security-page.tsx` · `components/marketing/shimmer-button.tsx` · `components/marketing/site-footer.tsx` · `components/pwa-install-prompt.tsx`
- `components/status-badge.tsx` · `components/ui/avatar.tsx` · `components/ui/card.tsx` · `components/ui/chart.tsx` · `components/ui/progress.tsx`
- `components/ui/select.tsx` · `components/ui/table.tsx` · `components/ui/tabs.tsx` · `docs/research/capital/claude/roadmap.ts` · `docs/research/capital/claude/strategy-engine.ts`
- `docs/research/capital/claude/types.ts` · `i18n/navigation.ts` · `lib/capital/index.ts` · `lib/dashboard/status-hero-copy.ts` · `lib/format.ts`
- `lib/horizon/intake/actions.ts` · `lib/horizon/intake/text-service.ts` · `lib/office/auth-copy.ts` · `lib/office/case-copy.ts` · `lib/office/case-detail-copy.ts`
- `lib/office/repositories/documents.ts` · `lib/office/repositories/profiles.ts` · `lib/office/supabase/auth-utils.ts` · `lib/office/supabase/client.ts` · `lib/office/supabase/ownership.ts`
- `lib/opportunity-engine.ts` · `lib/partners/adapter.ts` · `public/sw.js` · `scripts/local-e2e-setup.mjs` · `scripts/terra-preflight.mjs`
- `scripts/write-impressum.mjs`

### Knip: неизползвани експорти и типове по файл

- `components/affiliate/kfz-calculator.tsx` — exports: kfzCalculatorFields, kfzCalculatorCopy | `components/brand/horizon-wordmark.tsx` — exports: BRAND_PATTERN
- `components/dashboard/document-analyzer.tsx` — exports: DocumentAnalyzer | `components/finance/contract-action-board.tsx` — exports: factsFromContract
- `components/marketing/letter-envelope.tsx` — exports: OPEN_MS, SCAN_MS, FLIP_MS; types: Side | `components/marketing/letter-scenarios.ts` — types: LetterBlock, Tone
- `components/marketing/public-layer-page.tsx` — exports: PublicSecurityPage | `components/onboarding/steps.tsx` — exports: TourStep
- `components/ui/badge.tsx` — exports: badgeVariants | `components/ui/button.tsx` — exports: buttonVariants
- `components/ui/dialog.tsx` — exports: DialogClose, DialogOverlay, DialogPortal, DialogTrigger | `components/ui/dropdown-menu.tsx` — exports: DropdownMenuPortal, DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent
- `components/ui/sheet.tsx` — exports: SheetTrigger, SheetClose, SheetFooter | `components/ui/sidebar.tsx` — exports: SidebarGroupAction, SidebarInput, SidebarMenuAction, SidebarMenuSkeleton, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarSeparator, useSidebar
- `components/vollmacht/vollmacht-wizard.tsx` — exports: EMPTY_WIZARD_DATA; types: WizardScopeOption | `components/welcome-desk/manager/types.ts` — types: CandidateStage, WorkerLang
- `lib/admin/ai.ts` — types: AiAgentRow | `lib/admin/api.ts` — types: ApiArea
- `lib/admin/connectors.ts` — types: ConnectorEnvKey | `lib/admin/emails.ts` — types: EmailKindCount
- `lib/admin/integrations.ts` — types: ProviderRow, EmailConnectionSummary | `lib/admin/logs.ts` — exports: LOG_PAGE_SIZE
- `lib/admin/platform.ts` — types: PlatformTableCount | `lib/admin/settings.ts` — exports: SETTING_KEYS
- `lib/admin/ui-copy.ts` — exports: ADMIN_UI | `lib/affiliate-offers.ts` — exports: affiliateOfferCategories, affiliateOfferStatuses; types: AffiliateOfferStatus
- `lib/affiliate/analytics-request.ts` — exports: affiliateLocales | `lib/affiliate/analytics.ts` — exports: isMissingTable
- `lib/affiliate/attribution.ts` — exports: OPTIMIZE_SESSION_PARAM | `lib/affiliate/awin.ts` — exports: AWIN_API_BASE, AWIN_MAX_WINDOW_DAYS, awinStatuses
- `lib/affiliate/operator-auth.ts` — exports: OPERATOR_SECRET_HEADER, MIN_OPERATOR_SECRET_LENGTH, readOperatorSecret | `lib/affiliate/reconcile.ts` — exports: emptyTotals
- `lib/affiliate/summary.ts` — exports: SUMMARY_ROW_LIMIT; types: OfferSummary | `lib/ai/search.ts` — exports: findCatalogEntry, buildAnswerMessages
- `lib/ai/web-search.ts` — exports: OPENROUTER_CHAT_ENDPOINT; types: WebSearchRole | `lib/benefits/types.ts` — types: SaveBenefitCheckInput
- `lib/canonical-tax-model.ts` — types: VerificationStatus, UserConfirmationState | `lib/capital/calculations.ts` — types: TraceOperation, GoalFeasibility
- `lib/capital/engine.ts` — exports: REQUIRED_SURPLUS_KEYS, readMoneyFact, readPositiveIntegerFact | `lib/capital/financial-fact.ts` — exports: isFinancialFactStatus, isFinancialFactType; types: FinancialFactValue
- `lib/capital/intake/categories.ts` — exports: CAPITAL_INTAKE_VALUE_KINDS; types: CapitalIntakeValueKind | `lib/capital/integration/analysis-input.ts` — exports: isAnalysisInputEmpty
- `lib/capital/integration/p0-fixtures.ts` — exports: OWNER_ID, financialProfile | `lib/capital/integration/source-adapters.ts` — exports: SOURCE_FACT_KEY_MAP, evidenceReferenceFor, belongsToHousehold, CAPITAL_DEFAULT_CURRENCY
- `lib/capital/integration/source-contracts.ts` — types: DocumentRow, CaseRow, CapitalSourceOrigin, AdaptedFact, CapitalAdapterIssueCode | `lib/capital/provenance.ts` — exports: AI_DERIVED_SOURCES, hasUsableProvenance
- `lib/capital/publish/preparation.ts` — types: PublishPreparationIssueCode, PublishPreparationIssue | `lib/capital/review/lifecycle.ts` — exports: REVIEW_TRANSITIONS; types: ReviewTransitionIssueCode, ReviewTransitionIssue
- `lib/capital/runtime/p0-status.ts` — exports: CAPITAL_P0_STATUSES, CAPITAL_P0_AREAS, CAPITAL_SCHEMA_REQUIREMENTS; types: CapitalP0Status, CapitalP0Area, CapitalSchemaRequirement | `lib/capital/validation.ts` — exports: FINANCIAL_FACT_ISSUE_CODES
- `lib/commercial/analytics.ts` — types: AnalyticsFigure | `lib/commercial/entitlements.ts` — exports: ENTITLEMENT_DECISIONS, checkAllEntitlements; types: EntitlementDecision
- `lib/commercial/plans.ts` — exports: PRODUCT_TIERS; types: BillingPeriod | `lib/commercial/subscription.ts` — exports: SUBSCRIPTION_STATUSES, isSubscriptionStatus, SUBSCRIPTION_ACTIONS, ACTION_TARGET, SUBSCRIPTION_REFUSALS; types: SubscriptionRefusal
- `lib/commercial/workspace.ts` — exports: WORKSPACE_KINDS, isWorkspaceKind, WORKSPACE_ROLES, isWorkspaceRole, WORKSPACE_ACTIONS, isWorkspaceAction; types: WorkspaceKind | `lib/contracts/extraction.ts` — exports: contractExtractionSchema
- `lib/control-tower/view-model.ts` — exports: SECTION_STATES, ATTENTION_KINDS; types: SectionState, TowerCase, TowerDeadline, TowerDocument, TowerRun, TowerApproval, AttentionKind | `lib/cookies/consent.ts` — exports: COOKIE_NOTICE_STORAGE_KEY
- `lib/dashboard/attention.ts` — types: AttentionKind | `lib/dashboard/contracts-data.ts` — exports: UNCATEGORIZED_CATEGORY
- `lib/documents/extraction.ts` — exports: extractPdfText | `lib/elster-provider.ts` — exports: elsterSafetyNotice, elsterCredentialPolicy, elsterReviewPackageSummaryFor, UnconfiguredElsterProvider; types: ElsterState, SubmissionRole, SubmissionReceipt, ElsterProvider
- `lib/finanzamt-requests.ts` — types: FinanzamtRequestStatus, FinanzamtRequest | `lib/fms-2025-registry.ts` — exports: fms2025FormCount; types: FormVerificationStatus
- `lib/forum/contract.ts` — exports: forumMemberCategories; types: ForumMemberCategory | `lib/home-office/cerebras-provider.ts` — exports: analyzeBescheidImageWithCerebras
- `lib/home-office/groq-provider.ts` — exports: groqAnalysisSchema | `lib/home-office/provider.ts` — exports: AI_PROVIDER_NOT_CONFIGURED
- `lib/home-office/types.ts` — types: DemoDocumentStatus | `lib/horizon/agent-runs/contract.ts` — exports: AGENT_RUN_ENGINE_VERSION, AGENT_RUN_EVENT_STATUSES, TERMINAL_RUN_STATUSES, TERMINAL_STEP_STATUSES; types: AgentRunEventStatus, RunReferenceKind
- `lib/horizon/agent-runs/dispatcher.ts` — exports: DEFAULT_EVENT_BATCH, DEFAULT_RUN_BATCH, DEFAULT_VISIBILITY_TIMEOUT_SECONDS, createOwnerDispatcher, runStatusForEvent, dispatchFailure | `lib/horizon/agent-runs/errors.ts` — exports: AGENT_RUN_ERROR_CODES, isAgentRunErrorCode
- `lib/horizon/agent-runs/executor.ts` — exports: DEFAULT_RUN_TIMEOUT_MS, isTerminal; types: ExecutedStep | `lib/horizon/agent-runs/idempotency.ts` — exports: isValidIdempotencyKey
- `lib/horizon/agent-runs/index.ts` — exports: AGENT_RUN_ENGINE_VERSION, AgentRunRepository, AgentRunService, createDispatcher, createOwnerDispatcher, planRun, assertRegisteredAgents, executePlan, MAX_STEPS_PER_RUN, createAssistantStepRunner, deriveRunIdempotencyKey, deriveEventIdempotencyKey, canTransitionRun, canTransitionStep, allowedRunTransitions, allowedStepTransitions, backoffMs, shouldRetry, eventAppliesToRun, safeErrorMessage; types: AgentRun, AgentRunEvent, AgentRunEventType, AgentRunStatus, AgentStep, AgentStepStatus, RunReference, RunStepDescriptor, AgentRunsContext, DispatchSummary, PlannedRun, StepRunner, StepOutcome, AgentRunErrorCode | `lib/horizon/agent-runs/lifecycle.ts` — exports: isStepTerminal
- `lib/horizon/agent/safety.ts` — exports: AGENT_SAFETY_REASONS; types: AgentSafetyReason | `lib/horizon/agent/team.ts` — exports: ALPHA_TEAM_VERSION, ALPHA_DEPARTMENTS, AUTONOMY_LEVELS; types: AlphaDepartment, AutonomyLevel
- `lib/horizon/agentur/copy.ts` — exports: agenturCopy | `lib/horizon/agentur/mappings.ts` — exports: AGENTUR_VERAENDERUNGSMITTEILUNG_MAPPING, agenturMappedTemplateIds
- `lib/horizon/agentur/registry.ts` — exports: AGENTUR_ROUTE_KINDS, AGENTUR_FORM_SUPPORT, AGENTUR_FORM_REQUIRED_FACTS; types: AgenturOfficialRoute, AgenturFormSupport, AgenturOfficialForm | `lib/horizon/ai-connect/credentials.ts` — exports: credentialFingerprint
- `lib/horizon/ai-connect/provider-resilience.ts` — exports: HERMES_WARMUP_BUDGET_MS, DEFAULT_RETRY_AFTER_SECONDS, MAX_RETRY_AFTER_SECONDS, MAX_WARMUP_ATTEMPTS, ATTEMPT_TIMEOUT_MS, isFallbackEligible, clientWarmupDelayMs, extractProviderToken | `lib/horizon/ai-connect/provider-types.ts` — exports: BUILT_IN_PROVIDER_IDS, RESERVED_PROVIDER_IDS, PROVIDER_ID_PATTERN
- `lib/horizon/ai-connect/providers.ts` — exports: customProviderConfig | `lib/horizon/ai/assistant-status-copy.ts` — exports: assistantStatusCopy
- `lib/horizon/ai/context.ts` — types: CaseContextFact | `lib/horizon/ai/guard.ts` — exports: FORBIDDEN_DECISIONS
- `lib/horizon/ai/module-rails.ts` — exports: MODULE_CAPABILITIES | `lib/horizon/ai/operating-agents.ts` — exports: OPERATING_INPUT_REQUIREMENTS, OPERATING_INPUT_OPTIONALS, OPERATING_OUTPUT_KINDS, OPERATING_PROVENANCE_FIELDS; types: OperatingInputRequirement, OperatingInputOptional, OperatingOutputKind, OperatingProvenanceField, OperatingAgentInputContract, OperatingAgentOutputContract, OperatingAgentEvidence, OperatingAgentEscalation
- `lib/horizon/ai/operating-launch.ts` — types: OperatingLaunchResult | `lib/horizon/business-consultant/case-provisioning.ts` — exports: BUSINESS_CASE_REQUEST_PREFIX
- `lib/horizon/business-consultant/contract.ts` — exports: EVIDENCE_CLASSES, PLAYBOOK_HORIZONS, PLAYBOOK_PRIORITIES, MAX_LIST_ITEM_LENGTH | `lib/horizon/business-consultant/duplicate-invoice.ts` — exports: DUPLICATE_REASONS; types: DuplicateReason, DuplicateGroup
- `lib/horizon/business-consultant/e-invoice.ts` — exports: E_INVOICE_FORMATS; types: EInvoiceFormat, EInvoiceCheck | `lib/horizon/business-consultant/finance-integrations.ts` — exports: AUTH_METHODS, CONNECTION_STATES; types: AuthMethod, ConnectionState
- `lib/horizon/business-consultant/finance.ts` — types: MonthlyFinanceRow | `lib/horizon/business-consultant/health-score.ts` — exports: STALE_EVIDENCE_DAYS, LIQUIDITY_FULL_COVERAGE_MONTHS, HEALTH_BANDS, HEALTH_COMPONENT_KEYS; types: HealthBand, HealthComponentKey, HealthEvidenceProfile, HealthFreshness, HealthScoreComponent, HealthContradiction
- `lib/horizon/business-consultant/invoice-reconciliation.ts` — exports: RECONCILIATION_STATUSES; types: ReconciliationStatus, ReconciliationLine | `lib/horizon/business-consultant/runs.ts` — exports: specialistRunReferences
- `lib/horizon/business-profile/validation.ts` — exports: BUSINESS_LEGAL_FORMS, BUSINESS_REVENUE_BANDS, BUSINESS_BOOKKEEPING_METHODS, BUSINESS_E_INVOICE_STATUSES | `lib/horizon/case/contract.ts` — exports: isCaseIntent; types: CaseIntentValue
- `lib/horizon/case/index.ts` — exports: CaseEngineRepository | `lib/horizon/case/lifecycle.ts` — exports: statusRank
- `lib/horizon/case/missing-info.ts` — exports: REQUIRED_FACT_KEYS | `lib/horizon/case/repository.ts` — types: NewDraftInput, NewFactInput, RepoResult
- `lib/horizon/case/repository/shared.ts` — types: DocumentPageText, DraftReviewStatus, HorizonCaseAction, HorizonCaseStatus, MissingInformation | `lib/horizon/connectors/store.ts` — exports: SMTP_CONNECTOR_KEY; types: ConnectorSource
- `lib/horizon/contracts/review.ts` — types: ContractMissingField, ContractRiskLevel | `lib/horizon/email/google-oauth.ts` — exports: googleOAuthConfig
- `lib/horizon/guide/intents.ts` — exports: GUIDE_PATH | `lib/horizon/intake/direct-upload-service.ts` — exports: CASE_DOCUMENT_BUCKET
- `lib/horizon/intake/extract.ts` — types: StoredPage | `lib/horizon/jobcenter/copy.ts` — exports: jobcenterCopy
- `lib/horizon/jobcenter/mappings.ts` — exports: JOBCENTER_HAUPTANTRAG_MAPPING, JOBCENTER_WBA_MAPPING, jobcenterMappedTemplateIds | `lib/horizon/jobcenter/registry.ts` — exports: JOBCENTER_ROUTE_KINDS, JOBCENTER_FORM_SUPPORT; types: JobcenterOfficialRoute, JobcenterFormSupport, JobcenterOfficialForm
- `lib/horizon/kuendigung/copy.ts` — exports: kuendigungCopy | `lib/horizon/kuendigung/facts.ts` — exports: KUENDIGUNG_TIMING_KINDS
- `lib/horizon/kuendigung/letter.ts` — exports: letterHasAddressableRecipient | `lib/horizon/kuendigung/manifest.ts` — exports: LETTER_OUTPUT_SHA_PREFIX
- `lib/horizon/letters/scaffold.ts` — types: AddressBlock | `lib/horizon/modules/registry.ts` — exports: homeModuleKey, homeModuleIcon
- `lib/horizon/organizations/contract.ts` — exports: ORGANIZATION_MEMBER_MANAGER_ROLES; types: CaseSharing | `lib/horizon/pdf/actions.ts` — exports: listTemplatesForYear
- `lib/horizon/pdf/fill.ts` — exports: PDF_BLANK_REASONS, PDF_REFUSAL_CODES; types: PdfBlankReason, PdfRefusalCode | `lib/horizon/pdf/manifest.ts` — exports: FORM_OUTPUT_SHA_PREFIX, SIGNED_SHA_PREFIX
- `lib/horizon/pdf/overlay-fill.ts` — exports: OVERLAY_REFUSAL_CODES, placementsForPage; types: OverlayRefusalCode, OverlayBlank | `lib/horizon/pdf/overlay-map.ts` — exports: OVERLAY_FIELD_KINDS, OVERLAY_FORMATS, ANLAGE_N_2025_MAPPING, ANLAGE_VORSORGEAUFWAND_2025_MAPPING, ANLAGE_KIND_2025_MAPPING, ANLAGE_SONDERAUSGABEN_2025_MAPPING, ANLAGE_HAUSHALTSNAHE_2025_MAPPING, ANLAGE_N_DOPPELTE_HAUSHALTSFUEHRUNG_2025_MAPPING, ANLAGE_AUSSERGEWOEHNLICHE_BELASTUNGEN_2025_MAPPING, ANLAGE_UNTERHALT_2025_MAPPING
- `lib/horizon/pdf/registry.ts` — exports: PDF_FORM_CAPABILITIES, PDF_AUTHORITIES, FMS_2025_REFERENCE_DOCUMENTS; types: PdfAuthority | `lib/horizon/pdf/signature-plan.ts` — exports: SIGNATURE_TYPES, SIGNATURE_IMAGE_FORMATS, JOINT_ASSESSMENT_FACT_KEYS; types: SignatureType, SignaturePlanFailure
- `lib/horizon/pdf/signature-writer.ts` — types: SignatureWriteSuccess, SignatureWriteFailure | `lib/horizon/pdf/source.ts` — exports: isCapability
- `lib/horizon/pdf/writer.ts` — exports: PDF_WRITER_STATUS; types: FieldReader | `lib/horizon/platform/status.ts` — exports: isAutomationWebhookConfigured; types: PlatformCapability
- `lib/horizon/send/actions.ts` — exports: sendApprovedDraft | `lib/horizon/send/record.ts` — exports: SEND_EVENT_PREFIX, SEND_STATES; types: SendEventMetadata
- `lib/horizon/send/registry.ts` — exports: smtpConfig | `lib/horizon/send/send-plan.ts` — exports: SEND_BLOCKERS, isRetryable; types: VerifiedAttachment
- `lib/horizon/sentinel/contract.ts` — types: SentinelConnectorStatus, SentinelFinding | `lib/horizon/service-requests/registry.ts` — exports: SERVICE_REQUEST_TYPES, isServiceRequestType
- `lib/horizon/steuer/registry.ts` — exports: FMS_CATALOG_URL, ELSTER_FORM_URL, BMF_FORMS_URL, TAX_YEAR_STATES, STEUER_FORM_SUPPORT; types: SteuerForm | `lib/horizon/unterlagen/actions.ts` — exports: confirmDocumentKind
- `lib/horizon/unterlagen/classify.ts` — exports: RISK_STATES, NEXT_ACTIONS; types: RiskSignal | `lib/horizon/vollmacht/mvp.ts` — exports: MANDATE_PURPOSES, VOLLMACHT_STATUSES, SIGNATURE_METHODS, MAX_SIGNATURE_PNG_BYTES; types: SignatureMethod
- `lib/horizon/vollmacht/schema.ts` — exports: providerCategories; types: AuthorityScope | `lib/horizon/vorlagen/common-fields.ts` — exports: ownFieldKeys, fieldLabelFor
- `lib/horizon/vorlagen/index.ts` — exports: vorlagenByCategory; types: VorlageCategoryId, VorlageField, VorlageLetter | `lib/horizon/vorlagen/slugs.ts` — types: VorlageSlug
- `lib/horizon/vorlagen/types.ts` — types: VorlageFieldKind, VorlageFaq, VorlageContent, VorlageLetter, VorlageSource | `lib/i18n/dictionaries.ts` — exports: locales
- `lib/inkasso/case-access.ts` — exports: caseRouteError | `lib/inkasso/facts.ts` — exports: CASE_STATUSES; types: CaseParties
- `lib/inkasso/rule-pack.ts` — exports: VERZUG_ZUSCHLAG_PCT, WIDERSPRUCH_DAYS, INKASSO_REDUKTION, DISCLAIMER; types: Assessment, Risk, Position | `lib/journey/events.ts` — exports: JOURNEY_EVENTS; types: JourneyEventInput
- `lib/journey/terms.ts` — exports: TERMS_PURPOSE | `lib/kintex-smart-dashboard.ts` — exports: smartDashboardEnvironment, smartDashboardModules; types: SmartDashboardModuleStatus, SmartDashboardDataSource
- `lib/navigation/horizon-nav.ts` — types: NavGroupId | `lib/notifications/rules.ts` — exports: FEATURE_CATALOG, accountAgeDays, deadlinesWithin, hasAnyActivity; types: SnapshotContract, SnapshotSaving
- `lib/notifications/service.ts` — exports: EMAIL_MAX_AGE_MS, loadActivitySnapshot | `lib/office/ai/guards.ts` — exports: aiLimits
- `lib/office/ai/interviewer.ts` — exports: INTERVIEW_PROMPT_VERSION | `lib/office/ai/routing.ts` — exports: ROUTING_PROMPT_VERSION
- `lib/office/cases/validation.ts` — exports: caseIntents, caseStatuses, locales, isLocale, isCaseIntent, isCaseStatus | `lib/office/locales.ts` — types: AppLocale
- `lib/office/repositories/cases.ts` — types: NewCase, CaseUpdate | `lib/office/supabase/auth.ts` — exports: assertOwnership
- `lib/office/supabase/database.ts` — types: AgentRunStatus, AgentStepStatus, AgentRunEventType, AgentRunEventStatus, BusinessDiagnosisStatus, BusinessPlaybookStatus, BusinessDocumentCategory, BusinessFinanceKind, BusinessFinanceSource, BusinessEvidenceClass | `lib/office/workflow/deterministic.ts` — exports: requiredFactKeys
- `lib/office/workflow/interfaces.ts` — exports: intentLabel; types: FactExtractor | `lib/office/workflow/ocr-provider.ts` — types: OcrProvider
- `lib/onboarding/state.ts` — exports: onboardingSegment | `lib/one/copy.ts` — exports: oneCenterCopy
- `lib/optimize/flow.ts` — exports: partnerForCategory | `lib/provider-audit.ts` — exports: getProviderAudit, redactAuditMetadata, isSubmissionAllowed
- `lib/puck/slugs.ts` — exports: PUCK_SLUG_PATTERN, PUCK_SLUG_MAX_LENGTH | `lib/ratgeber/index.ts` — exports: guideTopicsByCategory; types: GuideCategory, GuideCategoryId, GuideLocaleContent, GuideSource
- `lib/ratgeber/slugs.ts` — types: GuideSlug | `lib/ratgeber/types.ts` — types: GuideLocaleContent, GuideSource
- `lib/scanner/camera.ts` — exports: REAR_CAMERA_CONSTRAINTS | `lib/scanner/pages.ts` — types: SavedScanPage
- `lib/scanner/profile-prefill.ts` — exports: EMPTY_PREFILL | `lib/scanner/session.ts` — exports: STABLE_CORNER_TOLERANCE_PX, STABLE_FRAMES_REQUIRED; types: SavedScanPageRef
- `lib/scanner/synth.ts` — exports: rng | `lib/scanner/vision.ts` — exports: grayFromRGBA, blur5, sobel, edges, houghLines, bestQuad; types: EdgeResult, Line, HoughOptions
- `lib/schufa/plan.ts` — exports: SCHUFA_DISCLAIMER; types: SchufaActionKind, SchufaAction | `lib/seo/json-ld.ts` — exports: itemListJsonLd, organizationLogoUrl
- `lib/seo/metadata.ts` — exports: htmlLang | `lib/service-center/catalog.ts` — exports: serviceStatuses
- `lib/service-center/future-services.ts` — types: FutureServiceAuthority, FutureServiceIntegration | `lib/service-request.ts` — types: ServiceRequestLocale
- `lib/status.ts` — types: DataStatus | `lib/tax-pipeline.ts` — exports: getSelectedFormStatus; types: TaxPipelineIssue
- `lib/tax-questionnaire-schema.ts` — exports: verifiedTaxQuestions, verifiedConditionalRules, isApplicableTaxQuestion, taxQuestionnaireAudit, taxQuestionnaireSourceAudit; types: TaxQuestionCategory, QuestionnaireFieldType, RequiredStatus, VerificationStatus | `lib/utils.ts` — exports: daysUntil, formatCurrency, formatDate
- `lib/value/grundversorgung.ts` — exports: GRUNDVERSORGUNG_NOTICE_DAYS, isEnergyCategory | `lib/value/your-value.ts` — exports: DEADLINE_HORIZON_DAYS
- `lib/welcome-desk/access.ts` — exports: WELCOME_DESK_TITLE_PREFIX | `lib/welcome-desk/checklist.ts` — exports: CHECKLIST_DOCUMENT_KEYS, isChecklistDocumentKey, checklistDocumentLabels, checklistSteps; types: ChecklistDocumentKey, ChecklistUiLocale
- `lib/welcome-desk/pilot-copy.ts` — exports: art9Version | `lib/welcome-desk/pilot.ts` — exports: WELCOME_DESK_TITLE_PREFIX, INVITE_TTL_MS
- `lib/welcome-desk/scope-guard.ts` — exports: SCOPE_OUTCOMES, scopeTopicAliases; types: ScopeOutcome, ScopeAllowedTopic | `lib/workplace/state-machine.ts` — exports: workplaceStatuses
- `ops-console/src/collectors/platform.mjs` — exports: platformHosts | `ops-console/src/collectors/supabase.mjs` — exports: PRESENCE_SHOWS_EMAIL, supabaseHosts
- `ops-console/src/config.mjs` — exports: CONFIG_KEYS, supabaseProjectRef | `ops-console/src/env.mjs` — exports: DEFAULT_ENV_FILE
- `ops-console/src/guard.mjs` — exports: OutboundRequestRefused, RequestRefused | `ops-console/src/radar.mjs` — exports: SEVERITIES
- `ops-console/src/server.mjs` — exports: createServer | `ops-console/src/snapshot.mjs` — exports: OPS_SNAPSHOT_VERSION
- `scripts/ai-run-state.mjs` — exports: runStatePath | `scripts/horizon-context.mjs` — exports: INDEX_PATH, extractByHeadingName, extractGovernance, ledgerPhaseHeading, ledgerFrozenSummary, masterMapContext, main, PRODUCED_KEYS
- `scripts/steward/fetch.mjs` — exports: DEFAULT_TIMEOUT_MS, DEFAULT_MAX_BYTES, USER_AGENT, ResponseTooLargeError, fetchJsonWithToken | `scripts/steward/forum-contract.mjs` — exports: FORUM_RULES_BG
- `scripts/steward/guard.mjs` — exports: OutboundRequestRefused, RequestRefused | `scripts/steward/health-monitor.mjs` — exports: HORIZON_PRODUCTION_URL, HORIZON_REPOSITORY, readOpenPullRequests
- `scripts/steward/legal-monitor.mjs` — exports: RELEVANCE_TERMS, readSource | `scripts/steward/product-intel.mjs` — exports: PRODUCT_DATA_SOURCES
- `scripts/steward/redact.mjs` — exports: REDACTION_RULE_IDS, SECRET_ENV_NAMES, MIN_SECRET_LENGTH

### Граф: нулеви входящи връзки извън разпознатите route entry points


- **app (1):** `app/actions/office/cases.ts`
- **components (33):** `components/brand/horizon-wordmark.test.tsx`, `components/business/business-profile-form.tsx`, `components/dashboard/ai-home-office-chat.tsx`, `components/dashboard/charts/index.ts`, `components/dashboard/missing-information-interviewer.tsx`, `components/dashboard/status-hero.tsx`, `components/dashboard/workplace-action-center.tsx`, `components/finance/contract-center-workspace.tsx`, `components/finance/dashboard-workspace.tsx`, `components/finance/document-explanation.tsx`, `components/finance/document-facts-review.tsx`, `components/finance/kindergeld-navigator.tsx`, `components/finance/module-workspaces.tsx`, `components/finance/reminder-review.tsx`, `components/finance/response-draft-review.tsx`, `components/horizon/horizon-home.tsx`, `components/marketing/data-flow-visual.tsx`, `components/marketing/financial-os-overview.tsx`, `components/marketing/hero.tsx`, `components/marketing/layer0-orbit.tsx`, `components/marketing/legal-banner.tsx`, `components/marketing/line-shadow-text.tsx`, `components/marketing/opportunity-check.tsx`, `components/marketing/opportunity-demo.tsx`, `components/marketing/product-opportunity-board.tsx`, `components/marketing/public-security-page.tsx`, `components/marketing/shimmer-button.tsx`, `components/marketing/site-footer.tsx`, `components/pwa-install-prompt.tsx`, `components/ui/avatar.tsx`, `components/ui/progress.tsx`, `components/ui/select.tsx`, `components/ui/tabs.tsx`
- **docs (2):** `docs/research/capital/claude/roadmap.ts`, `docs/research/capital/claude/strategy-engine.ts`
- **i18n (2):** `i18n/navigation.ts`, `i18n/request.ts`
- **lib (35):** `lib/admin/api-catalog.generated.ts`, `lib/capital/index.ts`, `lib/capital/integration/p0-fixtures.ts`, `lib/commercial/analytics.ts`, `lib/commercial/entitlements.ts`, `lib/commercial/subscription.ts`, `lib/commercial/workspace.ts`, `lib/home-office/demo-repository.ts`, `lib/home-office/provider.ts`, `lib/horizon/agent-runs/testing/fake-supabase.ts`, `lib/horizon/ai/guard.ts`, `lib/horizon/business-consultant/duplicate-invoice.ts`, `lib/horizon/business-consultant/e-invoice.ts`, `lib/horizon/business-consultant/invoice-reconciliation.ts`, `lib/horizon/business-consultant/testing/fake-supabase.ts`, `lib/horizon/intake/actions.ts`, `lib/horizon/intake/direct-upload-client.ts`, `lib/horizon/intake/direct-upload.fake.ts`, `lib/horizon/organizations/contract.ts`, `lib/horizon/pdf/operations.ts`, `lib/kintex-smart-dashboard.ts`, `lib/office/auth-copy.ts`, `lib/office/case-copy.ts`, `lib/office/case-detail-copy.ts`, `lib/office/repositories/documents.ts`, `lib/office/repositories/profiles.ts`, `lib/office/supabase/auth-utils.ts`, `lib/office/supabase/client.ts`, `lib/office/supabase/ownership.ts`, `lib/opportunity-engine.ts`, `lib/partners/adapter.ts`, `lib/scanner/synth.ts`, `lib/scanner/worker-entry.ts`, `lib/service-center/future-services.ts`, `lib/workplace/state-machine.ts`
- **root (3):** `next-env.d.ts`, `proxy.ts`, `vitest.config.ts`
- **supabase (1):** `supabase/functions/send-sms/index.ts`


## Неизползвани текстове/преводи

- `messages/bg.json` и `messages/de.json` имат по 533 ключа и идентична структура. Сравнение на ключовете не откри липсващи преводи.
- Един текстов ключ няма намерена употреба в `.ts`/`.tsx` извън JSON речниците: `documentsPage.notReady` в двата езика.
  - BG: „Автоматичното разчитане на документи е в подготовка. Можеш вече да качваш и съхраняваш документите си сигурно.“
  - DE: „Das automatische Auslesen von Dokumenten ist in Vorbereitung. Du kannst deine Dokumente bereits sicher hochladen und speichern.“
  Това е кандидат за премахване след потвърждение, че няма динамично извикване.
- `lib/admin/ui-copy.ts`: 275 ключа; 15 нямат статична употреба в `.ts`/`.tsx`: `openMenu`, `shellSearchGroup`, `total`, `filterAll`, `kpiRevenue`, `securitySessions`, `integrationsAvailable`, `integrationsPlanned`, `commercialDecision`, `platformIntegrations`, `aiAgent`, `aiRole`, `aiScope`, `aiVersion`, `emailsSmtpConfigured`. Навигационните ключове са изключени от този списък, защото се използват динамично чрез `copy.nav[item.id]` и `copy.navGroups[group]`.
- `lib/horizon/business-consultant/ui-copy.ts`: 126 ключа; статичният анализ маркира 10 без пряко `copy.key` обращение: `risks`, `opportunities`, `all`, `priority`, `reject`, `postpone`, `viewDocuments`, `invoiceSource`, `apiBlocked`, `runObjective`. Проверка за динамично индексиране е нужна преди изтриване.
- `pnpm i18n:unused` завърши успешно и отчете 536 сканирани записа и 20 „dynamic/indirect“ ключа за преглед; това е различен, по-консервативен скенер. Допълнителното сравнение търси ключове/стойности в 1 096 `.ts`/`.tsx` файла и допуска възможни динамични употреби.

## Стари UI екрани за редизайн

Кандидатите по-долу са повърхности за UX инвентаризация, **не** предложения за премахване. Самата възраст или стил не могат да се установят надеждно от import графа.

- Структурата е `app/` — маршрути, layout-и и API; `components/` — изгледи и интерактивни части; `lib/` — домейн логика, заявки и модели. Картата отчита съответно 216, 204 и 412 модула. Границата не е абсолютна: например `app/dashboard/page.tsx` съдържа зареждане на профил/дела и проверка на onboarding.
- **B2C табло:** `/dashboard` и `/[locale]/dashboard` водят към общия dashboard. Редизайнът да запази данните за договори, документи, срокове, случаи и onboarding; отдели ги от визуалния слой, без да променя бизнес поведение.
- **B2C самостоятелни потоци:** `/steuer`, `/steuer/providers`, `/steuer/review`, `/finanzamt`, `/kindergeld`, `/vertraege`, `/documents`, `/service-center`, `/profil`, `/konto/sicherheit` и `/email-generator`. Инвентаризирай ги като общи SaaS OS навигационни/работни пространства; не премахвай домейн функциите им.
- **B2B workspace:** `/business` използва `components/business/business-consultant-dashboard.tsx` и `lib/horizon/business-consultant/`. Това е естествен кандидат за новото B2B работно пространство; запази diagnosis, action center, документи, финанси и human approvals.
- **Общ работен екран:** `/[locale]/control-tower` агрегира лични и бизнес дела, срокове, документи, agent runs и approvals. Подходящ е като ориентир за общия модел B2B + B2C, не като доказано стар екран.
- **Оперативни екрани:** `/[locale]/welcome-desk/*` е staff workflow; `/[locale]/admin/*` е ограничена вътрешна конзола с отделен access gate. Не ги обединявай с клиентския UI без отделно продуктово решение.
- **Маркетинг и публични страници:** `components/marketing/*`, `/`, `/pricing`, `/angebote/*`, `/versicherungen` и тематичните страници са отделен публичен funnel. Редизайнът трябва да запази affiliate обозначенията, правните текстове и локализираните route-и.
- Препоръчителен ред: избери целевата навигация и общите B2B/B2C shell-и; картографирай route → component → `lib` зависимости; след това замествай само UI слоя. `lib/horizon/`, `lib/commercial/` и `lib/control-tower/` са активна логика, не cleanup кандидати по подразбиране.
