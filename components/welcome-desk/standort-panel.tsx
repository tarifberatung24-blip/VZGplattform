"use client"

import { useCallback, useEffect, useState } from "react"
import { Check, Link2, Plus, RefreshCw, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { checklistSteps, type ChecklistStatus } from "@/lib/welcome-desk/checklist"
import { siteCopy, statusLabel } from "@/lib/welcome-desk/pilot-copy"

type ChecklistItem = { key: string; status: ChecklistStatus }
type SiteCase = {
  id: string
  title: string
  institution: string | null
  organizationId: string | null
  language: string
  checklist: ChecklistItem[]
}
type Org = { organizationId: string; role: string }

const STATUS_CYCLE: readonly ChecklistStatus[] = ["todo", "in_progress", "done", "blocked", "not_applicable"]

const PILL_STYLES: Record<ChecklistStatus, string> = {
  done: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  in_progress: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  todo: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  blocked: "bg-red-500/15 text-red-700 dark:text-red-400",
  not_applicable: "bg-muted text-muted-foreground",
}

function workerLanguageOf(value: string): "bg" | "de" | "ro" {
  return value === "de" || value === "ro" ? value : "bg"
}

function displayName(title: string): string {
  const parts = title.split(" · ")
  return parts.length >= 2 ? (parts[1] ?? title) : title
}

/**
 * Horizon Manager: the employer workspace for one site's onboarding.
 * One row is one employee; the six pills are the six administrative steps.
 * A click on a pill moves that step one status forward; the link button copies
 * the worker's invite URL (issuing it first when the manager has not copied it
 * in this session, because the database keeps only the token's hash).
 */
export function StandortPanel({ locale }: { locale: string }) {
  const copy = locale === "de" ? siteCopy.de : siteCopy.bg
  const labels = locale === "de" ? statusLabel.de : statusLabel.bg
  const [cases, setCases] = useState<SiteCase[]>([])
  const [orgs, setOrgs] = useState<Org[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [name, setName] = useState("")
  const [employer, setEmployer] = useState("")
  const [language, setLanguage] = useState<"bg" | "de" | "ro">("bg")
  const [organizationId, setOrganizationId] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [invitePaths, setInvitePaths] = useState<Record<string, string>>({})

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
    const body = await response.json() as { caseId?: string; invitePath?: string | null }
    if (body.caseId && body.invitePath) {
      setInvitePaths((current) => ({ ...current, [body.caseId as string]: body.invitePath as string }))
      setCopiedId(body.caseId)
    }
    setName("")
    setEmployer("")
    setDialogOpen(false)
    await load()
  }

  async function cycleStatus(caseId: string, stepKey: string, status: ChecklistStatus) {
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(status) + 1) % STATUS_CYCLE.length]
    const response = await fetch("/api/horizon/welcome-desk/checklist", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId, stepKey, status: next }),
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

  async function copyInvite(caseId: string, forceNew: boolean) {
    setError(null)
    let path = forceNew ? undefined : invitePaths[caseId]
    if (!path) {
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
      path = body.invitePath
      if (!path) {
        setError(copy.failed)
        return
      }
      setInvitePaths((current) => ({ ...current, [caseId]: path as string }))
    }
    const item = cases.find((entry) => entry.id === caseId)
    const target = `${window.location.origin}/${workerLanguageOf(item?.language ?? "bg")}${path}`
    try {
      await navigator.clipboard.writeText(target)
    } catch {
      // Clipboard denial must not block the row; the link stays cached for a retry.
    }
    setCopiedId(caseId)
    window.setTimeout(() => {
      setCopiedId((current) => (current === caseId ? null : current))
    }, 2000)
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-52 shrink-0 flex-col border-r border-border md:flex">
        <div className="flex h-14 items-center border-b border-border px-4 text-sm font-semibold tracking-tight">
          {copy.appName}
        </div>
        <nav className="p-2">
          <span className="flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-foreground">
            <Users className="size-4" aria-hidden="true" />
            {copy.navTeam}
          </span>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
          <h1 className="truncate text-lg font-semibold tracking-tight">{copy.title}</h1>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            {copy.addEmployee}
          </Button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6">
          {error ? <p role="alert" className="mb-4 text-sm text-destructive">{error}</p> : null}

          {cases.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              {copy.empty}
            </p>
          ) : (
            <ul className="space-y-2">
              {cases.map((item) => {
                const lang = workerLanguageOf(item.language)
                return (
                  <li key={item.id} className="paper flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                    <div className="min-w-40 flex-1">
                      <p className="truncate text-sm font-semibold">{displayName(item.title)}</p>
                      {item.institution ? (
                        <p className="truncate text-xs text-muted-foreground">{item.institution}</p>
                      ) : null}
                    </div>

                    <Badge variant="outline" className="font-mono text-[11px]">
                      {lang.toUpperCase()}
                    </Badge>

                    <div className="flex flex-wrap items-center gap-1">
                      {item.checklist.map((step) => {
                        const stepLabel =
                          checklistSteps.find((entry) => entry.key === step.key)?.label[lang] ?? step.key
                        return (
                          <button
                            key={step.key}
                            type="button"
                            onClick={() => void cycleStatus(item.id, step.key, step.status)}
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-75",
                              PILL_STYLES[step.status],
                            )}
                          >
                            {stepLabel}
                            <span className="sr-only">{labels[step.status]}</span>
                          </button>
                        )
                      })}
                    </div>

                    <div className="flex items-center gap-1 md:ml-auto">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void copyInvite(item.id, false)}
                      >
                        {copiedId === item.id ? (
                          <Check className="size-4 text-primary" aria-hidden="true" />
                        ) : (
                          <Link2 className="size-4" aria-hidden="true" />
                        )}
                        {copiedId === item.id ? copy.copied : copy.copyLink}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={copy.newLink}
                        onClick={() => void copyInvite(item.id, true)}
                      >
                        <RefreshCw className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </main>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.dialogTitle}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              void createCase()
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="horizon-manager-name">{copy.name}</Label>
              <Input
                id="horizon-manager-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-manager-site">{copy.site}</Label>
              <Input
                id="horizon-manager-site"
                value={employer}
                onChange={(event) => setEmployer(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horizon-manager-language">{copy.language}</Label>
              <select
                id="horizon-manager-language"
                value={language}
                onChange={(event) => setLanguage(event.target.value as "bg" | "de" | "ro")}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="bg">BG</option>
                <option value="ro">RO</option>
                <option value="de">DE</option>
              </select>
            </div>
            {orgs.length > 1 ? (
              <div className="space-y-1.5">
                <Label htmlFor="horizon-manager-org">{copy.organization}</Label>
                <select
                  id="horizon-manager-org"
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="" />
                  {orgs.map((org) => (
                    <option key={org.organizationId} value={org.organizationId}>
                      {org.organizationId}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending ? copy.creating : copy.create}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
