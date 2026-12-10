"use client"

import Link from "next/link"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { ArrowLeft, Trash2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { DeskCard, DeskEmpty, DeskPageHeader, DeskSectionHeader, DeskStatusBadge, deskPage, deskRail } from "@/components/ui/desk"

type Member = { userId: string; role: string; email: string | null; self: boolean }
type Org = { id: string; name: string }

const errorKey: Record<string, "notFound" | "already" | "lastOwner" | "forbidden" | "unavailable" | "invalid"> = {
  USER_NOT_FOUND: "notFound",
  ALREADY_MEMBER: "already",
  LAST_OWNER: "lastOwner",
  MEMBER_MANAGEMENT_FORBIDDEN: "forbidden",
  MEMBER_MANAGEMENT_UNAVAILABLE: "unavailable",
  MEMBER_INPUT_INVALID: "invalid",
}

/**
 * Welcome Desk team screen for an organization's owner/admin: add a worker (or
 * team member) by the e-mail of an existing account, or remove someone. All
 * rules are enforced by `/api/horizon/welcome-desk/members` and the database.
 */
export function TeamPanel({ organizations }: { organizations: Org[] }) {
  const { locale, t } = useLanguage()
  const copy = t.agency.team
  const [organizationId, setOrganizationId] = useState(organizations[0]?.id ?? "")
  const [members, setMembers] = useState<Member[]>([])
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"worker" | "member">("worker")
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null)

  const describe = useCallback((code: unknown) => {
    const key = typeof code === "string" ? errorKey[code] : undefined
    return key ? copy.errors[key] : copy.errors.failed
  }, [copy])

  const load = useCallback(async () => {
    if (!organizationId) return
    const response = await fetch(`/api/horizon/welcome-desk/members?organizationId=${organizationId}`, { cache: "no-store" })
    const body = await response.json().catch(() => null)
    if (response.ok) setMembers(body?.members ?? [])
    else setMessage({ tone: "danger", text: describe(body?.code) })
  }, [organizationId, describe])

  useEffect(() => { void load() }, [load])

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setMessage(null)
    const response = await fetch("/api/horizon/welcome-desk/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId, email, role }),
    }).catch(() => null)
    const body = await response?.json().catch(() => null)
    if (response?.ok) {
      setEmail("")
      setMessage({ tone: "success", text: copy.added })
      await load()
    } else {
      setMessage({ tone: "danger", text: describe(body?.code) })
    }
    setPending(false)
  }

  async function remove(userId: string) {
    setMessage(null)
    const response = await fetch("/api/horizon/welcome-desk/members", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId, userId }),
    }).catch(() => null)
    const body = await response?.json().catch(() => null)
    if (response?.ok) await load()
    else setMessage({ tone: "danger", text: describe(body?.code) })
  }

  const roleLabel = (value: string) => copy.roles[value as keyof typeof copy.roles] ?? value

  return (
    <div className={deskPage}>
      <div className={cn(deskRail, "space-y-4")}>
        <DeskPageHeader
          title={copy.title}
          description={copy.description}
          action={
            <Link href={localizedPath("/welcome-desk/standort", locale)} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
              <ArrowLeft className="size-4" aria-hidden="true" />
              {copy.back}
            </Link>
          }
        />

        {organizations.length > 1 ? (
          <select
            aria-label={copy.title}
            value={organizationId}
            onChange={(event) => setOrganizationId(event.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            {organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select>
        ) : null}

        <DeskCard className="p-4">
          <form onSubmit={add} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1 text-xs font-medium text-slate-500">
              {copy.email}
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 block h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-slate-400"
              />
            </label>
            <label className="text-xs font-medium text-slate-500">
              {copy.role}
              <select
                value={role}
                onChange={(event) => setRole(event.target.value === "member" ? "member" : "worker")}
                className="mt-1 block h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                <option value="worker">{copy.roles.worker}</option>
                <option value="member">{copy.roles.member}</option>
              </select>
            </label>
            <button type="submit" disabled={pending} className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-60">
              {copy.add}
            </button>
          </form>
          <p className="mt-2 text-xs text-slate-400">{copy.hint}</p>
          {message ? <p role="status" className={cn("mt-2 text-sm", message.tone === "success" ? "text-emerald-700" : "text-red-700")}>{message.text}</p> : null}
        </DeskCard>

        <DeskCard>
          <DeskSectionHeader title={copy.title} count={members.length} />
          {members.length === 0 ? (
            <DeskEmpty>{copy.empty}</DeskEmpty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {members.map((member) => (
                <li key={member.userId} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
                    {member.email ?? `${member.userId.slice(0, 8)}…`}
                    {member.self ? <span className="ml-2 text-xs text-slate-400">{copy.you}</span> : null}
                  </span>
                  <DeskStatusBadge tone={member.role === "worker" ? "info" : "neutral"}>{roleLabel(member.role)}</DeskStatusBadge>
                  <button
                    type="button"
                    onClick={() => void remove(member.userId)}
                    aria-label={copy.remove}
                    title={copy.remove}
                    className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-700"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DeskCard>
      </div>
    </div>
  )
}
