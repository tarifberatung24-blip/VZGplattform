import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ControlTower } from "@/components/control-tower/control-tower"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { isLocale, defaultLocale, type Locale } from "@/lib/i18n/dictionaries"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"
import { createCaseEngine } from "@/lib/horizon/case"
import { createAgentRunService } from "@/lib/horizon/agent-runs"
import { buildControlTower, type ControlTowerInput } from "@/lib/control-tower/view-model"

export const metadata: Metadata = {
  title: "Контролна кула | HORIZON by VZG",
  description:
    "Единен изглед: лични и бизнес дела, срокове, документи, активност на агентите и чакащи одобрения. / Einheitliche Ansicht: persönliche und geschäftliche Vorgänge, Fristen, Dokumente, Agenten-Aktivität und offene Freigaben.",
}

/**
 * The unified Control Tower.
 *
 * It reads the owner's position from the existing systems — the case engine, the
 * document and deadline tables, the business profile and the agent-runs API — and
 * assembles them into one view. It creates no second store and writes nothing.
 *
 * Every source is fetched defensively: a missing migration or an unavailable
 * service yields `null` for that section, which the view model reports as
 * `unavailable`, never as an empty list. A signed-out visitor is redirected to
 * the localized login exactly like every other protected surface.
 */
export default async function ControlTowerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/control-tower`))

  const householdId = await ensureHousehold(supabase)
  const engine = await createCaseEngine()
  const runsContext = await createAgentRunService()

  const [casesResult, deadlinesResult, documentsResult, businessResult, runsResult, runSummary] = await Promise.all([
    engine.repository ? engine.repository.listMine(100) : Promise.resolve({ data: null, error: null }),
    supabase.from("deadlines").select("id,title,due_at,status").eq("user_id", user.id).order("due_at", { ascending: true, nullsFirst: false }).limit(20),
    supabase.from("documents").select("id,original_filename,processing_status,created_at").eq("household_id", householdId).order("created_at", { ascending: false }).limit(20),
    // The business profile lives in its own migration; when it is absent the
    // query errors and the section is reported unavailable, not empty.
    supabase.from("business_profiles").select("business_name,industry").eq("owner_id", user.id).maybeSingle(),
    runsContext.service ? runsContext.service.runs.listRuns({ limit: 20 }) : Promise.resolve({ data: null, error: null }),
    runsContext.service ? runsContext.service.runs.summarizeRuns() : Promise.resolve({ data: null, error: null }),
  ])

  const cases =
    casesResult.error || casesResult.data === null
      ? null
      : (casesResult.data ?? []).map((item) => ({
          id: item.id,
          title: item.title,
          status: item.status,
          createdAt: item.createdAt,
          // Business cases are provisioned under the generic `general` module
          // (see business-consultant/case-provisioning.ts); every named module is
          // a personal one.
          scope: item.module === "general" ? ("business" as const) : ("personal" as const),
        }))

  const runs =
    runsResult.error || runsResult.data === null
      ? null
      : (runsResult.data ?? []).map((run) => ({ id: run.id, objective: run.objective, status: run.status, createdAt: run.createdAt }))

  // A run waiting for a human decision is an approval the owner must act on.
  const approvals =
    runsResult.error || runsResult.data === null
      ? null
      : (runsResult.data ?? [])
          .filter((run) => run.status === "awaiting_approval")
          .map((run) => ({ id: run.id, summary: run.objective, runId: run.id, requestedAt: run.createdAt }))

  const awaitingApprovalCount = runSummary.data ? runSummary.data.byStatus.awaiting_approval ?? 0 : null

  const input: ControlTowerInput = {
    locale,
    firstName: user.user_metadata?.first_name ?? null,
    businessProfile: businessResult.error ? null : businessResult.data ? { businessName: businessResult.data.business_name, industry: businessResult.data.industry } : null,
    cases,
    deadlines: deadlinesResult.error ? null : (deadlinesResult.data ?? []).map((item) => ({ id: item.id, title: item.title, dueAt: item.due_at, status: item.status })),
    documents: documentsResult.error ? null : (documentsResult.data ?? []).map((item) => ({ id: item.id, filename: item.original_filename, processingStatus: item.processing_status, createdAt: item.created_at })),
    runs,
    approvals,
    awaitingApprovalCount,
  }

  return <ControlTower model={buildControlTower(input)} />
}
