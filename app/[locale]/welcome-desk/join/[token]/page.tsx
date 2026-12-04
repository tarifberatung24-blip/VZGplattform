import { WorkerJoin } from "@/components/welcome-desk/worker-join"
import { openInvite } from "@/lib/welcome-desk/invite-upload"
import { workerCopy } from "@/lib/welcome-desk/pilot-copy"
import { isLocale } from "@/lib/i18n/dictionaries"
import { createAdminClient } from "@/lib/office/supabase/admin"

export const dynamic = "force-dynamic"

export const metadata = { robots: { index: false, follow: false } }

export default async function WorkerInvitePage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>
}) {
  const { locale: raw, token } = await params
  const locale = isLocale(raw) ? raw : "bg"
  const fallback = locale === "de" ? workerCopy.de : workerCopy.bg
  if (!createAdminClient()) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4">
        <p className="text-sm text-muted-foreground">{fallback.closed}</p>
      </main>
    )
  }
  const invite = await openInvite(token)
  if (!invite) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4">
        <p role="alert" className="text-sm text-destructive">{fallback.missing}</p>
      </main>
    )
  }
  const copy = workerCopy[invite.language]
  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 py-8">
      <h1 className="text-xl font-semibold tracking-tight">{copy.title}</h1>
      {invite.institution ? <p className="mt-1 text-sm text-muted-foreground">{invite.institution}</p> : null}
      <div className="mt-6">
        <WorkerJoin token={token} language={invite.language} items={invite.checklist} art9OnFile={invite.art9OnFile} />
      </div>
    </main>
  )
}
