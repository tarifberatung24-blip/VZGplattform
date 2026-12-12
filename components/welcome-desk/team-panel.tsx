"use client"

import Link from "next/link"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { ArrowLeft, Trash2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { GlassCard, Badge, PillButton, deskPage, deskRail, DeskPageHeader, glassSurface } from "@/components/ui/desk"
import { formatMoney } from "@/lib/dashboard/contracts-data"

type Member = {
  userId: string
  role: "worker" | "member"
  email: string | null
  initials: string
  self?: boolean
}

type Org = { id: string; name: string }

type TeamPanelProps = {
  organizations: Org[]
}

export function TeamPanel({ organizations }: TeamPanelProps) {
  const { locale, t } = useLanguage()
  const copy = t.agency.team
  const [organizationId, setOrganizationId] = useState(organizations[0]?.id ?? "")
  const [members, setMembers] = useState<Member[]>([])
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"worker" | "member">("worker")
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<"" | "worker" | "member">("")

  const describe = useCallback((code: unknown) => {
    const key = typeof code === "string" ? code : undefined
    const errors: Record<string, string> = copy.errors
    return (key && errors[key]) || copy.errors.failed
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

  // Client-side filter
  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      m.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.userId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.initials && m.initials.toLowerCase().includes(searchQuery.toLowerCase()))
    const matchesRole = !roleFilter || m.role === roleFilter
    return matchesSearch && matchesRole
  })

  const roleFilterOptions = [
    { value: "", label: copy.showAll, icon: "Users" },
    { value: "worker", label: copy.workerRoles, icon: "UserRound" },
    { value: "member", label: copy.memberRoles, icon: "User" },
  ]

  return (
    <GlassCard className={deskPage}>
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
            onChange={(event) => {
              setOrganizationId(event.target.value)
              setSearchQuery("")
            }}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            {organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select>
        ) : null}

        <GlassCard className="p-4">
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

            <PillButton
              type="submit"
              disabled={pending}
            >
              {copy.add}
            </PillButton>

            {/* Search input */}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="mt-1 block h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-slate-400 placeholder-slate-400"
              placeholder={copy.searchPlaceholders ?? "Search"}
              aria-label={copy.searchAriaLabel ?? "Search members"}
            />

            {/* Role filter pills */}
            <div className="flex flex-wrap gap-2 mt-2">
              {roleFilterOptions.map(({ value, label, icon }) => (
                <PillButton
                  key={value}
                  variant={roleFilter === value ? "accent" : "glass"}
                  className="hidden sm:inline-flex"
                  onClick={() => {
                    setRoleFilter(value === "member" ? "member" : value === "worker" ? "worker" : "")
                    setSearchQuery("")
                  }}
                >
                  {label}
                </PillButton>
              ))}
            </div>
          </form>
        </GlassCard>

        <GlassCard>
          <div className="text-sm text-slate-500">{copy.stats.members}: {filteredMembers.length} / {members.length}</div>
          <GlassCard className="p-4">
            {filteredMembers.length === 0 ? (
              <p className="text-center text-slate-400">{copy.noMembers}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {filteredMembers.map((member) => (
                  <li key={member.userId} className="flex items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
                      {member.email ?? `${member.userId.slice(0, 8)}...`}
                      {member.self ? <span className="ml-2 text-xs text-slate-400">{copy.you}</span> : null}
                    </span>
                    <Badge
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-[var(--accent)] text-white"
                    >
                      {roleLabel(member.role)}
                    </Badge>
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
          </GlassCard>
        </GlassCard>
      </div>
    </GlassCard>
  )
}