# Codebase Map

Generated from TypeScript imports. Graph data: [public/code-map/graph.json](../public/code-map/graph.json).

Modules: **825** · Internal import links: **2266** · Critical (>500 lines): **13** · Warning (400–500): **10**

## Top 10 Hubs

- `lib/i18n/dictionaries.ts` — in 119: `app/[locale]/[[...slug]]/page.tsx`, `app/[locale]/admin/forum/page.tsx`, `app/[locale]/anfrage/page.tsx`, +116; out 0: none
- `lib/supabase/server.ts` — in 102: `app/[locale]/[[...slug]]/page.tsx`, `app/[locale]/control-tower/page.tsx`, `app/[locale]/konto/vollmacht/page.tsx`, +99; out 1: `lib/supabase/config.ts`
- `components/ui/button.tsx` — in 74: `app/[locale]/admin/forum/page.tsx`, `app/[locale]/contact/contact-form.tsx`, `app/[locale]/ratgeber/[slug]/page.tsx`, +71; out 1: `lib/utils.ts`
- `lib/i18n/language-context.tsx` — in 57: `app/[locale]/contact/page.tsx`, `app/[locale]/email-generator/page.tsx`, `app/auth/error/page.tsx`, +54; out 1: `lib/i18n/dictionaries.ts`
- `components/brand/horizon-wordmark.tsx` — in 56: `app/[locale]/angebote/business-insurance/page.tsx`, `app/[locale]/contact/page.tsx`, `app/[locale]/guide/[caseId]/page.tsx`, +53; out 1: `lib/utils.ts`
- `lib/i18n/routing.ts` — in 45: `app/[locale]/admin/layout.tsx`, `app/api/integrations/google/callback/route.ts`, `app/api/integrations/google/connect/route.ts`, +42; out 1: `lib/i18n/dictionaries.ts`
- `lib/admin/access.ts` — in 38: `app/[locale]/admin/agents/page.tsx`, `app/[locale]/admin/ai/page.tsx`, `app/[locale]/admin/analytics/page.tsx`, +35; out 2: `lib/office/supabase/auth.ts`, `lib/admin/admin-emails.ts`
- `lib/admin/locale.ts` — in 36: `app/[locale]/admin/agents/page.tsx`, `app/[locale]/admin/ai/page.tsx`, `app/[locale]/admin/analytics/page.tsx`, +33; out 0: none
- `lib/office/supabase/database.ts` — in 33: `app/api/horizon/welcome-desk/hiring/route.ts`, `app/api/horizon/welcome-desk/messages/route.ts`, `app/api/office/cases/[id]/messages/route.ts`, +30; out 0: none
- `lib/horizon/case/index.ts` — in 31: `app/[locale]/control-tower/page.tsx`, `app/api/horizon/alpha-team/route.ts`, `app/api/horizon/cases/[id]/assistant/route.ts`, +28; out 3: `lib/supabase/server.ts`, `lib/supabase/config.ts`, `lib/horizon/case/repository.ts`

## Folders and Domains

- **app** (222): `app` 5 · `app/[locale]` 1 · `app/[locale]/[[...slug]]` 1 · `app/[locale]/admin` 2 · `app/[locale]/admin/agents` 1 · `app/[locale]/admin/ai` 1
  `app/[locale]/admin/analytics` 1 · `app/[locale]/admin/api` 1 · `app/[locale]/admin/commercial` 1 · `app/[locale]/admin/connectors` 1 · `app/[locale]/admin/data` 1 · `app/[locale]/admin/editor` 2
  `app/[locale]/admin/emails` 1 · `app/[locale]/admin/forum` 1 · `app/[locale]/admin/integrations` 1 · `app/[locale]/admin/logs` 1 · `app/[locale]/admin/platform` 1 · `app/[locale]/admin/security` 1
  `app/[locale]/admin/settings` 1 · `app/[locale]/admin/users` 1 · `app/[locale]/admin/users/[id]` 1 · `app/[locale]/ai-control-center` 1 · `app/[locale]/anfrage` 1 · `app/[locale]/angebote/[offer]` 1
  `app/[locale]/angebote/business-insurance` 1 · `app/[locale]/angebote/kfz` 1 · `app/[locale]/contact` 4 · `app/[locale]/control-tower` 1 · `app/[locale]/dashboard` 1 · `app/[locale]/email-generator` 3
  `app/[locale]/forum` 1 · `app/[locale]/go/[offer]` 1 · `app/[locale]/guide` 1 · `app/[locale]/guide/[caseId]` 2 · `app/[locale]/konto/integrationen/email` 1 · `app/[locale]/konto/vollmacht` 1
  `app/[locale]/kosten-senken` 1 · `app/[locale]/onboarding/email` 1 · `app/[locale]/onboarding/finish` 1 · `app/[locale]/onboarding/profile` 1 · `app/[locale]/onboarding/tour` 1 · `app/[locale]/p/[slug]` 1
  `app/[locale]/pruefung` 1 · `app/[locale]/ratgeber/[slug]` 1 · `app/[locale]/schufa` 1 · `app/[locale]/security` 2 · `app/[locale]/sentinel` 1 · `app/[locale]/versicherungen` 1
  `app/[locale]/vollmacht` 1 · `app/[locale]/vollmacht/organisation` 1 · `app/[locale]/vorlagen/[slug]` 2 · `app/[locale]/welcome-desk/join/[token]` 1 · `app/[locale]/welcome-desk/standort` 1 · `app/[locale]/zayavka` 1
  `app/actions/office` 1 · `app/affiliate-hinweis` 1 · `app/agb` 1 · `app/ai-control-center` 1 · `app/anfrage` 1 · `app/angebote/[offer]` 1
  `app/anspruch` 2 · `app/api/admin/connectors/smtp` 1 · `app/api/affiliate/callback` 1 · `app/api/affiliate/conversions` 1 · `app/api/affiliate/reconcile` 1 · `app/api/affiliate/savings` 1
  `app/api/affiliate/summary` 1 · `app/api/ai/search` 1 · `app/api/chat` 1 · `app/api/contracts` 1 · `app/api/contracts/[id]` 1 · `app/api/contracts/[id]/reminder` 1
  `app/api/documents/[id]` 1 · `app/api/documents/analyze` 1 · `app/api/documents/extract` 1 · `app/api/documents/review` 1 · `app/api/documents/upload` 1 · `app/api/generate-letter` 1
  `app/api/health` 1 · `app/api/horizon/agent-runs` 1 · `app/api/horizon/agent-runs/[id]` 1 · `app/api/horizon/agent-runs/[id]/cancel` 1 · `app/api/horizon/agent-runs/[id]/decision` 1 · `app/api/horizon/agent-runs/[id]/retry` 1
  `app/api/horizon/agent-runs/dispatch` 1 · `app/api/horizon/agent-runs/events` 1 · `app/api/horizon/ai-connect` 1 · `app/api/horizon/ai-credentials` 1 · `app/api/horizon/ai-credentials/test` 1 · `app/api/horizon/ai-providers` 1
  `app/api/horizon/ai/agents` 1 · `app/api/horizon/alpha-team` 1 · `app/api/horizon/business-consultant/actions` 1 · `app/api/horizon/business-consultant/diagnosis` 1 · `app/api/horizon/business-consultant/documents` 1 · `app/api/horizon/business-consultant/finance` 1
  `app/api/horizon/business-consultant/health` 1 · `app/api/horizon/business-consultant/profile` 1 · `app/api/horizon/business-consultant/runs` 1 · `app/api/horizon/business-consultant/specialists` 1 · `app/api/horizon/business-profile` 1 · `app/api/horizon/cases/[id]/assistant` 1
  `app/api/horizon/cases/[id]/document-kind` 1 · `app/api/horizon/cases/[id]/documents` 1 · `app/api/horizon/cases/[id]/documents/finalize` 1 · `app/api/horizon/cases/[id]/documents/upload-url` 1 · `app/api/horizon/cases/[id]/letter` 1 · `app/api/horizon/cases/[id]/tax-form` 1
  `app/api/horizon/maintenance/pending-uploads/sweep` 1 · `app/api/horizon/scan/extract` 1 · `app/api/horizon/scan/pages` 1 · `app/api/horizon/sentinel` 1 · `app/api/horizon/vollmacht/advisor` 1 · `app/api/horizon/welcome-desk/candidates/[id]/agent-events` 1
  `app/api/horizon/welcome-desk/candidates/[id]/agent-events/[eventId]/decision` 1 · `app/api/horizon/welcome-desk/candidates/[id]/documents` 1 · `app/api/horizon/welcome-desk/candidates/[id]/documents/[documentId]` 1 · `app/api/horizon/welcome-desk/checklist` 1 · `app/api/horizon/welcome-desk/checklist/[caseId]/documents` 1 · `app/api/horizon/welcome-desk/guidance` 1
  `app/api/horizon/welcome-desk/hiring` 1 · `app/api/horizon/welcome-desk/invite` 1 · `app/api/horizon/welcome-desk/invite/[token]/documents` 1 · `app/api/horizon/welcome-desk/messages` 1 · `app/api/horizon/welcome-desk/onboarding` 1 · `app/api/inkasso/cases` 1
  `app/api/inkasso/cases/[id]` 1 · `app/api/inkasso/cases/[id]/drafts` 1 · `app/api/inkasso/cases/[id]/evaluate` 1 · `app/api/inkasso/cases/[id]/extract` 1 · `app/api/inkasso/cases/[id]/facts` 1 · `app/api/inkasso/cases/[id]/review` 1
  `app/api/integrations/google/callback` 1 · `app/api/integrations/google/connect` 1 · `app/api/integrations/google/disconnect` 1 · `app/api/journey` 1 · `app/api/kindergeld/draft` 1 · `app/api/leads` 1
  `app/api/notifications` 1 · `app/api/notifications/run` 1 · `app/api/office/cases` 1 · `app/api/office/cases/[id]` 1 · `app/api/office/cases/[id]/detail` 1 · `app/api/office/cases/[id]/documents` 1
  `app/api/office/cases/[id]/documents/list` 1 · `app/api/office/cases/[id]/drafts` 1 · `app/api/office/cases/[id]/messages` 1 · `app/api/office/cases/[id]/workflow` 1 · `app/api/office/documents/[id]/extract` 1 · `app/api/office/documents/[id]/ocr` 1
  `app/api/office/documents/[id]/signed-url` 1 · `app/api/office/drafts/[id]/approve` 1 · `app/api/office/drafts/[id]/export` 1 · `app/api/optimize/[sessionId]` 1 · `app/api/optimize/[sessionId]/confirm` 1 · `app/api/optimize/start` 1
  `app/api/radar` 1 · `app/api/schufa/analyze` 1 · `app/api/schufa/extract` 1 · `app/api/service-requests` 1 · `app/api/service-requests/claim` 1 · `app/api/steuer/pdf` 1
  `app/api/vollmacht/campaign-events` 1 · `app/api/vollmacht/documents` 1 · `app/api/vollmacht/documents/[id]` 1 · `app/api/vollmacht/documents/[id]/ready` 1 · `app/api/vollmacht/documents/[id]/revoke` 1 · `app/api/vollmacht/documents/[id]/send` 1
  `app/api/vollmacht/documents/[id]/sign` 1 · `app/api/vollmacht/documents/[id]/wet-ink` 1 · `app/api/vollmacht/templates` 1 · `app/app` 1 · `app/assistant` 1 · `app/auth` 1
  `app/auth/callback` 1 · `app/auth/error` 1 · `app/auth/forgot-password` 1 · `app/auth/login` 1 · `app/auth/logout` 1 · `app/auth/mfa-verify` 1
  `app/auth/sign-up` 1 · `app/auth/sign-up-success` 1 · `app/auth/update-password` 1 · `app/business` 1 · `app/contact` 1 · `app/dashboard` 1
  `app/datenschutz` 1 · `app/documents` 1 · `app/email-generator` 1 · `app/finanzamt` 1 · `app/finanzbildung` 1 · `app/go/[offer]` 1
  `app/impressum` 1 · `app/kindergeld` 1 · `app/konto/sicherheit` 1 · `app/pricing` 1 · `app/profil` 1 · `app/protected` 1
  `app/service-center` 1 · `app/steuer` 1 · `app/steuer/providers` 1 · `app/steuer/review` 1 · `app/vertraege` 1 · `app/welcome-desk` 1
  `app/widerruf` 1 · `app/za-nas` 1 · `app/zayavka` 1
- **components** (174): `components` 5 · `components/admin` 24 · `components/affiliate` 8 · `components/agentur` 1 · `components/ai` 2 · `components/auth` 2
  `components/benefits` 2 · `components/brand` 3 · `components/business` 1 · `components/commercial` 1 · `components/control-tower` 1 · `components/cost-reduction` 2
  `components/dashboard` 5 · `components/finance` 21 · `components/forum` 3 · `components/guide` 12 · `components/horizon` 3 · `components/inkasso` 1
  `components/jobcenter` 1 · `components/journey` 4 · `components/kuendigung` 1 · `components/layout` 5 · `components/marketing` 15 · `components/navigation` 2
  `components/onboarding` 2 · `components/one` 3 · `components/saas-shell` 5 · `components/scanner` 1 · `components/schufa` 1 · `components/search` 1
  `components/sentinel` 1 · `components/seo` 1 · `components/steuer` 1 · `components/ui` 13 · `components/unterlagen` 1 · `components/vollmacht` 6
  `components/welcome-desk` 2 · `components/welcome-desk/manager` 11
- **docs** (3): `docs/research/capital/claude` 3
- **hooks** (1): `hooks` 1
- **i18n** (3): `i18n` 3
- **lib** (418): `lib` 20 · `lib/admin` 24 · `lib/affiliate` 13 · `lib/ai` 2 · `lib/benefits` 3 · `lib/capital` 8
  `lib/capital/intake` 1 · `lib/capital/integration` 4 · `lib/capital/publish` 1 · `lib/capital/review` 1 · `lib/capital/runtime` 2 · `lib/commercial` 6
  `lib/contracts` 1 · `lib/control-tower` 2 · `lib/cookies` 2 · `lib/dashboard` 3 · `lib/documents` 3 · `lib/forum` 4
  `lib/guide` 1 · `lib/home` 1 · `lib/home-office` 5 · `lib/horizon/agent` 3 · `lib/horizon/agent-runs` 11 · `lib/horizon/agent-runs/testing` 1
  `lib/horizon/agentur` 4 · `lib/horizon/ai` 9 · `lib/horizon/ai-connect` 6 · `lib/horizon/business-consultant` 15 · `lib/horizon/business-consultant/testing` 1 · `lib/horizon/business-profile` 1
  `lib/horizon/case` 10 · `lib/horizon/case/repository` 11 · `lib/horizon/connectors` 3 · `lib/horizon/contracts` 4 · `lib/horizon/cost-reduction` 2 · `lib/horizon/crypto` 1
  `lib/horizon/email` 4 · `lib/horizon/guide` 6 · `lib/horizon/intake` 14 · `lib/horizon/jobcenter` 4 · `lib/horizon/kuendigung` 5 · `lib/horizon/letters` 2
  `lib/horizon/modules` 2 · `lib/horizon/organizations` 1 · `lib/horizon/pdf` 17 · `lib/horizon/platform` 1 · `lib/horizon/send` 11 · `lib/horizon/sentinel` 1
  `lib/horizon/service-requests` 4 · `lib/horizon/steuer` 3 · `lib/horizon/unterlagen` 7 · `lib/horizon/vollmacht` 13 · `lib/horizon/vorlagen` 5 · `lib/horizon/vorlagen/templates` 4
  `lib/http` 1 · `lib/i18n` 5 · `lib/inkasso` 4 · `lib/journey` 8 · `lib/legal` 1 · `lib/navigation` 5
  `lib/notifications` 3 · `lib/office` 4 · `lib/office/ai` 4 · `lib/office/cases` 1 · `lib/office/repositories` 4 · `lib/office/supabase` 10
  `lib/office/workflow` 9 · `lib/onboarding` 3 · `lib/one` 2 · `lib/optimize` 1 · `lib/partners` 1 · `lib/puck` 6
  `lib/ratgeber` 6 · `lib/roi` 1 · `lib/scanner` 12 · `lib/schufa` 1 · `lib/seo` 4 · `lib/service-center` 3
  `lib/supabase` 8 · `lib/value` 2 · `lib/welcome-desk` 15 · `lib/workplace` 1
- **root** (3): `root` 3
- **supabase** (1): `supabase/functions/send-sms` 1

## Critical Files (>500 lines)

- `lib/scanner/vision.ts` — 743 lines
- `lib/ratgeber/topics-authorities.ts` — 696 lines
- `components/welcome-desk/standort-panel.tsx` — 688 lines
- `components/vollmacht/vollmacht-center.tsx` — 683 lines
- `lib/horizon/agent-runs/repository.ts` — 645 lines
- `lib/horizon/business-consultant/service.ts` — 612 lines
- `lib/horizon/ai/operating-agents.ts` — 586 lines
- `lib/ratgeber/topics-everyday.ts` — 555 lines
- `lib/admin/ui-copy.ts` — 548 lines
- `components/guide/case-workspace.tsx` — 545 lines
- `components/inkasso/inkasso-wizard.tsx` — 541 lines
- `lib/horizon/business-consultant/health-score.ts` — 534 lines
- `components/marketing/letter-envelope.tsx` — 533 lines
