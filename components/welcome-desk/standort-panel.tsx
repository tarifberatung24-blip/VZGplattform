"use client"

import { useCallback, useEffect, useState } from "react"
import { checklistSteps, type ChecklistStatus } from "@/lib/welcome-desk/checklist"
import { siteCopy, statusLabel } from "@/lib/welcome-desk/pilot-copy"

type ChecklistItem = { key: string; status: ChecklistStatus }
type SiteCase = {
  id: string
  title: string
  institution: string | null
  organizationId: string | null
  language: "bg" | "de" | "ro"
  checklist: ChecklistItem[]
  progress: { done: number; applicable: number }
}
type Org = { organizationId: string; role: string }

export function StandortPanel({ locale }: { locale: string }) {
  const copy = locale === "de" ? siteCopy.de : siteCopy.bg
  const labels = locale === "de" ? statusLabel.de : statusLabel.bg
  const [cases, setCases] = useState<SiteCase[]>([])
  const [orgs, setOrgs] = useState<Org[]>([])
  const [name, setName] = useState("")
  const [employer, setEmployer] = useState("")
  const [language, setLanguage] = useState<"bg" | "de" | "ro">("bg")
  const [organizationId, setOrganizationId] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [invitePath, setInvitePath] = useState<string | null>(null)

  const load = useCallback(async () => {
    const response = await fetch("/api/horizon/welcome-desk/checklist", { cache: "no-store" })
    if (!response.ok) {
      setError(copy.failed)
      return
    }
    const body = await response.json() as { cases?: SiteCase[]; organizations?: Org[] | null }
    setCases(body.cases ?? [])
    const nextOrgs = body.organizations ?? []
    setOrgs(nextOrgs)
    if (nextOrgs.length === 1) setOrganizationId(nextOrgs[0].organizationId)
  }, [copy.failed])

  useEffect(() => { void load() }, [load])

  async function createCase() {
    setPending(true)
    setError(null)
    setInvitePath(null)
    const response = await fetch("/api/horizon/welcome-desk/checklist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        employerName: employer,
        language,
        ...(organizationId ? { organizationId } : {}),
      }),
    })
    setPending(false)
    if (response.status === 403) {
      setError(copy.forbidden)
      return
    }
    if (!response.ok) {
      setError(copy.failed)
      return
    }
    const body = await response.json() as { invitePath?: string | null; organizationId?: string | null }
    setInvitePath(body.invitePath ?? null)
    setName("")
    await load()
  }

  async function setStatus(caseId: string, stepKey: string, status: ChecklistStatus) {
    const response = await fetch("/api/horizon/welcome-desk/checklist", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId, stepKey, status }),
    })
    if (response.status === 409) {
      setError(copy.art9Blocked)
      return
    }
    if (!response.ok) {
      setError(copy.failed)
      return
    }
    setError(null)
    await load()
  }

  async function renew(caseId: string) {
    const response = await fetch("/api/horizon/welcome-desk/invite", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId }),
    })
    if (!response.ok) {
      setError(copy.failed)
      return
    }
    const body = await response.json() as { invitePath?: string }
    setInvitePath(body.invitePath ?? null)
  }

  return (
    <div className="space-y-8">
      <form
        className="paper space-y-3 p-4"
        onSubmit={(event) => { event.preventDefault(); void createCase() }}
      >
        <label className="block text-sm">
          {copy.name}
          <input value={name} onChange={(event) => setName(event.target.value)} required className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          {copy.employer}
          <input value={employer} onChange={(event) => setEmployer(event.target.value)} required className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          {copy.language}
          <select value={language} onChange={(event) => setLanguage(event.target.value as "bg" | "de" | "ro")} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2">
            <option value="bg">BG</option>
            <option value="ro">RO</option>
            <option value="de">DE</option>
          </select>
        </label>
        {orgs.length > 1 ? (
          <label className="block text-sm">
            {copy.organization}
            <select value={organizationId} onChange={(event) => setOrganizationId(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2">
              <option value="" />
              {orgs.map((org) => <option key={org.organizationId} value={org.organizationId}>{org.organizationId}</option>)}
            </select>
          </label>
        ) : null}
        <button type="submit" disabled={pending} className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {pending ? copy.adding : copy.add}
        </button>
      </form>

      {invitePath ? (
        <p role="status" className="paper paper-note p-4 text-sm">
          {copy.invite}
          <span className="mt-2 block break-all font-mono text-xs">{`/${locale}${invitePath}`}</span>
        </p>
      ) : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      {cases.length === 0 ? <p className="text-sm text-muted-foreground">{copy.empty}</p> : null}
      <ul className="space-y-4">
        {cases.map((item) => (
          <li key={item.id} className="paper space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">{item.title}</h2>
                <p className="text-xs text-muted-foreground">{item.organizationId ? copy.shared : copy.private}</p>
              </div>
              <button type="button" onClick={() => void renew(item.id)} className="rounded-md border border-border px-2 py-1 text-xs">{copy.newLink}</button>
            </div>
            <ol className="space-y-2">
              {item.checklist.map((step) => {
                const label = checklistSteps.find((entry) => entry.key === step.key)?.label[item.language] ?? step.key
                return (
                  <li key={step.key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{label}</span>
                    <span className="text-xs text-muted-foreground">{labels[step.status]}</span>
                    <span className="flex gap-1">
                      {(["todo", "in_progress", "done", "blocked", "not_applicable"] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => void setStatus(item.id, step.key, status)}
                          className="rounded border border-border px-1.5 py-0.5 text-[11px]"
                        >
                          {labels[status]}
                        </button>
                      ))}
                    </span>
                  </li>
                )
              })}
            </ol>
          </li>
        ))}
      </ul>
    </div>
  )
}
