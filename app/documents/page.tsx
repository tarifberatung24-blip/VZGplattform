import { WorkspacePage } from "@/components/layout/workspace-page-header"
import { redirect } from "next/navigation"
import { LetterInbox } from "@/components/letters/letter-inbox"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { getDictionary } from "@/lib/i18n/dictionaries"
import { requestLocale } from "@/lib/i18n/server-locale"
import { LETTER_EXPLANATION_KIND } from "@/lib/letters/explanation"

export default async function Page() {
  const text = getDictionary(await requestLocale()).cleanup
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login?next=/documents")
  const householdId = await ensureHousehold(supabase)
  const [{ data: documents, error }, { data: explained }] = await Promise.all([
    supabase
      .from("documents")
      .select("id,original_filename,created_at")
      .eq("household_id", householdId)
      .order("created_at", { ascending: false }),
    // Own rows only (RLS user_id = auth.uid()); used for the "explained" badge.
    supabase
      .from("document_analysis_results")
      .select("document_id")
      .eq("user_id", user.id)
      .eq("result->>kind", LETTER_EXPLANATION_KIND),
  ])
  const explainedIds = new Set((explained ?? []).map((row) => String(row.document_id)))

  return (
    <WorkspacePage>
      <LetterInbox
        initialLetters={(documents ?? []).map((document) => ({ ...document, explained: explainedIds.has(document.id) }))}
        loadError={error ? text.documents.loadError : null}
      />
    </WorkspacePage>
  )
}
