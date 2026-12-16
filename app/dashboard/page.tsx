import { redirect } from "next/navigation"
import { cookies, headers } from "next/headers"
import { VzgDashboard } from "@/components/dashboard/vzg-dashboard"
import { consumerDashboardViewRedirect } from "@/lib/navigation/chat-first"
import { ChatDashboard } from "@/components/chat/chat-dashboard"
import { DashboardMore } from "@/components/dashboard/dashboard-more"
import { WorkerAgencyView } from "@/components/agency/worker-agency-view"
import { LetterExplainerView } from "@/components/letters/letter-explainer-view"
import { toDeadlineState } from "@/lib/letters/deadline-guard"
import { loadStoredLetterExplanation } from "@/lib/letters/stored"
import { suggestLetterRecipient } from "@/lib/letters/reply-draft"
import { loadEmailConnection } from "@/lib/horizon/email/connection"
import { UUID_PATTERN } from "@/lib/letters/explanation"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { AGENCY_VIEW, agencyViewDecision, resolveAgencyAccess } from "@/lib/welcome-desk/workspace-access"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { readOnboardingStep } from "@/lib/onboarding/profile"
import { greetingFirstName } from "@/lib/onboarding/display-name"
import { onboardingPath } from "@/lib/onboarding/state"
import { isOnboardingServiceId } from "@/lib/navigation/service-catalog"
import { LOCALE_COOKIE_KEY } from "@/lib/i18n/language-context"
import { isLocale, defaultLocale } from "@/lib/i18n/dictionaries"
import { createCaseEngine } from "@/lib/horizon/case"
import { createAgentRunService } from "@/lib/horizon/agent-runs"
import { buildChatHistory } from "@/lib/chat/history"
import { computeYourValue, type ValueSaving } from "@/lib/value/your-value"
import { findGrundversorgung, type GrundversorgungInput } from "@/lib/value/grundversorgung"

const LETTER_VIEW = "brief"
const OVERVIEW_VIEW = "overview"

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string; claim?: string; view?: string; doc?: string; from?: string; case?: string; start?: string; email?: string; email_error?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login?next=/dashboard")

  // Re-applied here, not only in the proxy: a user who has not finished
  // first-login onboarding must not reach the dashboard.
  //
  // The locale comes from the resolved route segment (proxy.ts sets x-locale),
  // not from the locale cookie. The cookie can be stale or reflect a previously
  // visited locale, and using it here sent a German visitor to /bg/onboarding/...
  // — a locale switch mid-flow. The route segment is what the user actually asked
  // for; the cookie fallback only covers a direct internal render.
  const routeLocale = (await headers()).get("x-locale")
  const storedLocale = (await cookies()).get(LOCALE_COOKIE_KEY)?.value
  const locale = isLocale(routeLocale) ? routeLocale : isLocale(storedLocale) ? storedLocale : defaultLocale
  const onboardingTarget = onboardingPath((await readOnboardingStep()).step, locale)
  if (onboardingTarget) redirect(onboardingTarget)

  const params = searchParams ? await searchParams : {}

  // A former `?view=` screen the chat replaced lands on the chat; the kept views fall through.
  const viewTarget = consumerDashboardViewRedirect(params.view, locale)
  if (viewTarget) redirect(viewTarget)

  // The worker "Agency" view exists only for a worker an organization added.
  // Checked here on the server with the caller's own session; the sidebar tab is
  // only a convenience and never the gate.
  let agencyOrganizationId: string | null = null
  if (params.view === AGENCY_VIEW) {
    const decision = agencyViewDecision(resolveAgencyAccess(await loadWelcomeDeskMemberships(supabase, user.id)), locale)
    if (decision.kind === "redirect") redirect(decision.to)
    agencyOrganizationId = decision.organizationId
  }

  const householdId = await ensureHousehold(supabase)

  // "Brief verstehen" (?view=brief&doc=<id>): one of the caller's own letters,
  // explained. A view of /dashboard so the proxy allow-list and the guards above
  // apply. The document is read with the caller's session and household (RLS:
  // household owner only); anything else goes back to the dashboard.
  if (params.view === LETTER_VIEW) {
    const fromAgency = params.from === AGENCY_VIEW
    const backHref = fromAgency ? `/${locale}/dashboard?view=${AGENCY_VIEW}` : `/${locale}/dashboard`
    const documentId = typeof params.doc === "string" && UUID_PATTERN.test(params.doc) ? params.doc : null
    const { data: letter } = documentId
      ? await supabase.from("documents").select("id,original_filename,extracted_text").eq("id", documentId).eq("household_id", householdId).maybeSingle()
      : { data: null }
    if (!letter) redirect(backHref)
    const [stored, deadlineStatus, emailConnection] = await Promise.all([
      loadStoredLetterExplanation(supabase, { documentId: letter.id, userId: user.id, locale }),
      // Owner-only (RLS). Before its migration the table is missing: no actions yet.
      supabase.from("letter_deadline_status").select("document_id,done_at,override_date").eq("document_id", letter.id).eq("user_id", user.id).maybeSingle(),
      loadEmailConnection(),
    ])
    const sourceText = typeof letter.extracted_text === "string" ? letter.extracted_text : ""
    const suggestedRecipient = suggestLetterRecipient({
      sourceText,
      senderName: stored.data?.explanation.senderName ?? null,
      ownEmail: user.email ?? emailConnection.email ?? null,
    })
    return (
      <LetterExplainerView
        key={`${letter.id}-${locale}`}
        documentId={letter.id}
        filename={letter.original_filename}
        initial={stored.data}
        backHref={backHref}
        initialDeadline={toDeadlineState(deadlineStatus.error ? null : deadlineStatus.data)}
        initialSuggestedRecipient={suggestedRecipient}
        gmailConnected={emailConnection.connected}
      />
    )
  }

  // The home is one chat. The older overview stays reachable as ?view=overview
  // until the owner has seen the chat and decides what else to retire; "Mehr" and
  // the worker "Agency" view are unchanged.
  if (!agencyOrganizationId && params.view !== "mehr" && params.view !== OVERVIEW_VIEW) {
    const chatEngine = await createCaseEngine()
    const [chatCases, chatLetters, chatProfile, emailConnection] = await Promise.all([
      chatEngine.repository ? chatEngine.repository.listMine(20) : Promise.resolve({ data: [], error: null }),
      supabase.from("documents").select("id,original_filename").eq("household_id", householdId).order("created_at", { ascending: false }).limit(3),
      supabase.from("profiles").select("first_name,last_name").eq("id", user.id).maybeSingle(),
      loadEmailConnection(),
    ])
    // `?case=<id>` continues one of the caller's own cases in the chat. It is read
    // with the caller's session; anything that is not theirs is simply not shown.
    const continued = chatEngine.repository && typeof params.case === "string" && UUID_PATTERN.test(params.case)
      ? await chatEngine.repository.getMine(params.case)
      : null
    // The continued case's conversation, read with the caller's own session (RLS):
    // its messages and the runs that still need the user. Best effort — a failed
    // read shows an empty conversation, never an error page.
    let initialItems: ReturnType<typeof buildChatHistory> = []
    if (continued?.data && chatEngine.repository) {
      const runEngine = await createAgentRunService()
      const [messages, runs] = await Promise.all([
        chatEngine.repository.listMessages(continued.data.id),
        runEngine.service && runEngine.schemaReady
          ? runEngine.service.runs.listRuns({ caseId: continued.data.id, limit: 20 })
          : Promise.resolve({ data: [], error: null }),
      ])
      initialItems = buildChatHistory({
        caseId: continued.data.id,
        messages: messages.data ?? [],
        runs: runs.data ?? [],
      })
    }
    return <ChatDashboard
      initialItems={initialItems}
      startServiceId={typeof params.start === "string" && isOnboardingServiceId(params.start) ? params.start : null}
      gmailConnected={emailConnection.connected}
      emailConnection={emailConnection}
      emailCallback={{
        status: typeof params.email === "string" ? params.email : null,
        error: typeof params.email_error === "string" ? params.email_error : null,
      }}
      firstName={greetingFirstName(chatProfile.data?.first_name, user.user_metadata)}
      costProfile={{
        firstName: greetingFirstName(chatProfile.data?.first_name, user.user_metadata),
        lastName: typeof chatProfile.data?.last_name === "string" ? chatProfile.data.last_name : null,
        email: user.email ?? emailConnection.email ?? null,
      }}
      claimRequestId={params.claim ?? null}
      initialCase={continued?.data ? { id: continued.data.id, title: continued.data.title } : null}
      recentCases={(chatCases.data ?? [])
        .filter((item) => item.status !== "completed" && item.status !== "cancelled")
        .slice(0, 3)
        .map((item) => ({ id: item.id, title: item.title }))}
      recentLetters={chatLetters.data ?? []}
    />
  }

  const engine = await createCaseEngine()
  const [profileResult, contractsResult, documentsResult, reviewDocumentsResult, deadlinesResult, casesResult, errorParam, energyResult, savingsResult] = await Promise.all([
    supabase.from("profiles").select("first_name,completeness,employment_status,household_size,monthly_income,monthly_fixed_costs").eq("id", user.id).maybeSingle(),
    supabase.from("contracts").select("id,title,category,provider_name,monthly_amount,status,created_at,end_date,cancellation_deadline,review_status").eq("household_id", householdId).order("created_at", { ascending: false }).limit(100),
    supabase.from("documents").select("id,original_filename,processing_status,created_at,size_bytes").eq("household_id", householdId).order("created_at", { ascending: false }).limit(6),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("household_id", householdId).eq("processing_status", "needs_review"),
    supabase.from("deadlines").select("id,title,due_at,status,created_at").eq("user_id", user.id).order("due_at", { ascending: true, nullsFirst: false }).limit(5),
    engine.repository ? engine.repository.listMine(100) : Promise.resolve({ data: [], error: null }),
    searchParams ? searchParams : Promise.resolve({} as { error?: string; claim?: string; view?: string }),
    supabase.from("contracts").select("id,title,category,provider_name,notes,extracted_facts").eq("household_id", householdId).in("category", ["electricity", "gas", "energy", "strom"]).limit(50),
    // Before the revenue-attribution migration this table is absent; the error is treated as "no savings yet".
    supabase.from("household_savings").select("status,annual_saving_cents").eq("user_id", user.id),
  ])

  const yourValue = computeYourValue(contractsResult.data ?? [], savingsResult.error ? [] : ((savingsResult.data ?? []) as ValueSaving[]))
  const grundversorgung = findGrundversorgung((energyResult.data ?? []) as GrundversorgungInput[])

  if (agencyOrganizationId) {
    const { data: organization } = await supabase.from("organizations").select("name").eq("id", agencyOrganizationId).maybeSingle()
    return <WorkerAgencyView
      organizationName={typeof organization?.name === "string" ? organization.name : null}
      contracts={contractsResult.data ?? []}
      documents={documentsResult.data ?? []}
      reviewCount={reviewDocumentsResult.count ?? 0}
    />
  }

  // "Mehr" is a view of the same page (?view=mehr) instead of a nested route, so the
  // proxy's route allow-list and auth/onboarding guards above apply unchanged.
  if (errorParam.view === "mehr") {
    return <DashboardMore
      reminders={deadlinesResult.data ?? []}
      contracts={contractsResult.data ?? []}
      reviewCount={reviewDocumentsResult.count ?? 0}
      profileCompleteness={profileResult.data?.completeness}
      yourValue={yourValue}
      grundversorgung={grundversorgung}
    />
  }

  return <VzgDashboard
    firstName={greetingFirstName(profileResult.data?.first_name, user.user_metadata)}
    profile={profileResult.data}
    contracts={contractsResult.data ?? []}
    documents={documentsResult.data ?? []}
    reviewCount={reviewDocumentsResult.count ?? 0}
    reminders={deadlinesResult.data ?? []}
    allCases={(casesResult.data ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      status: item.status,
      createdAt: item.createdAt,
      institution: item.institution ?? null,
    }))}
    claimRequestId={errorParam.claim ?? null}
    yourValue={yourValue}
    grundversorgung={grundversorgung}
  />
}
