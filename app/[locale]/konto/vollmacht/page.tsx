import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { WorkspacePage } from "@/components/layout/workspace-page-header"
import { VollmachtCenter } from "@/components/vollmacht/vollmacht-center"
import { vollmachtCopy } from "@/lib/horizon/vollmacht/copy"
import { createClient } from "@/lib/supabase/server"
import { loadEmailConnection } from "@/lib/horizon/email/connection"
import { loadProfilePrefill } from "@/lib/scanner/profile-prefill"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"
import { requestLocale } from "@/lib/i18n/server-locale"

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requestLocale()
  return { title: vollmachtCopy[locale].protectedTitle, robots: { index: false, follow: false } }
}

export default async function VollmachtCenterPage({
  searchParams,
}: {
  searchParams?: Promise<{ purpose?: string }>
}) {
  const locale = await requestLocale()
  const purpose = searchParams ? (await searchParams).purpose : undefined
  const initialPurpose = purpose === "kuendigung" || purpose === "tarifwechsel" || purpose === "auskunft" ? purpose : undefined
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/konto/vollmacht`))

  const [templateResult, documentsResult, providersResult, emailConnection] = await Promise.all([
    supabase.from("vollmacht_templates").select("id,template_key,provider_category,provider_key,version,legal_text,authority_scope,review_status,approved_at,expires_at").eq("language", "de").order("version", { ascending: false }),
    supabase.from("vollmacht_documents").select("id,document_reference,provider_name,provider_category,provider_contact_email,template_version,status,document_sha256,signed_at,send_status,storage_path").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("providers").select("id,name,category").order("name"),
    loadEmailConnection(),
  ])
  const profilePrefill = await loadProfilePrefill(supabase, user.id, user.email ?? null)

  return (
    <WorkspacePage>
      <VollmachtCenter
        locale={locale}
        userEmail={user.email ?? ""}
        templates={templateResult.data ?? []}
        templatesUnavailable={Boolean(templateResult.error)}
        providers={providersResult.data ?? []}
        documents={documentsResult.data ?? []}
        documentsUnavailable={Boolean(documentsResult.error)}
        emailConnection={emailConnection}
        profilePrefill={profilePrefill}
        initialPurpose={initialPurpose}
      />
    </WorkspacePage>
  )
}
