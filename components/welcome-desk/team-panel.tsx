"use client"

import Link from "next/link"
import { useCallback, useState } from "react"
import { Search, Users, UserRound, Mail, ShieldCheck } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { GlassCard, AccentCard, Badge, PillButton, StatCard } from "@/components/ui/desk"

type Member = {
  userId: string
  name: string
  role: "worker" | "member"
  email: string | null
  initials: string
}

type TeamPanelProps = {
  members: Member[]
  organizationName: string
  onInviteClick?: () => void
}

export function TeamPanel({ members, organizationName, onInviteClick }: TeamPanelProps) {
  const { locale, t } = useLanguage()
  const copy = t.agency.team

  // Client-side filter
  const [searchQuery, setSearchQuery] = useState("")
  const [filterRole, setFilterRole] = useState<"worker" | "member" | "">("")

  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.email?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
    const matchesRole = filterRole ? m.role === filterRole : true
    return matchesSearch && matchesRole
  })

  const roleLabels = {
    worker: t.agency.roles.worker,
    member: t.agency.roles.member,
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6">
      <div className="space-y-4">

        {/* Header */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--text)] sm:text-3xl">
              {copy.title}
            </h1>
            <p className="mt-1 text-sm text-[color:var(--text-muted)]">{copy.description}</p>
          </div>

          {/* Member count + Invite button */}
          <div className="flex items-center gap-3">
            <StatCard
              icon={Users}
              label={t.agency.team.manage}
              value={members.length}
            />
            <PillButton
              variant="accent"
              icon={UserRound}
              className="hidden sm:inline-flex"
              onClick={onInviteClick}
              aria-label={t.agency.team.add}
            >
              {t.agency.team.add}
            </PillButton>
          </div>
        </header>

        {/* Search + Role filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Search
              className="w-full rounded-full border border-[color:var(--glass-border)] bg-white/50 px-4 py-2 text-sm text-[color:var(--text)] outline-none placeholder:text-[color:var(--text-muted)] backdrop-blur-[20px]"
              aria-label={t.appShell.search}
              placeholder={t.appShell.search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <PillButton
              variant="glass"
              disabled={filterRole !== ""}
              className="hidden sm:inline-flex"
              onClick={() => setFilterRole("")}
              aria-label={filterRole ? "Filter aus" : "Alle anzeigen"}
            >
              {filterRole ? "Alle" : "Alle anzeigen"}
            </PillButton>
            <PillButton
              variant="glass"
              disabled={filterRole === "worker"}
              className="hidden sm:inline-flex"
              onClick={() => setFilterRole("worker")}
              aria-label="Nur Arbeiter anzeigen"
            >
              {roleLabels.worker}
            </PillButton>
            <PillButton
              variant="glass"
              disabled={filterRole === "member"}
              className="hidden sm:inline-flex"
              onClick={() => setFilterRole("member")}
              aria-label="Nur Mitglieder anzeigen"
            >
              {roleLabels.member}
            </PillButton>
          </div>
        </div>

        {/* Members grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredMembers.length === 0 ? (
            <GlassCard className="p-8 text-center">
              <p className="text-[color:var(--text-muted)]">{t.agency.empty}</p>
            </GlassCard>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredMembers.map((member) => (
                <li key={member.userId} className="group">
                  <GlassCard className={cn("p-4 flex flex-col sm:flex-row gap-3 hover:bg-white/60 transition-colors duration-200", "motion-reduce:transition-none")}>
                    <div className="sm:w-12 sm:h-12">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[color:var(--accent)] text-sm font-semibold">
                        {member.initials}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[color:var(--text)] sm:text-base truncate">{member.name}</p>
                      <Badge className="mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-[var(--accent)] text-white">
                        {roleLabels[member.role]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[color:var(--text-muted)] sm:mt-0">{member.email ?? t.common.unknown}</p>
                  </GlassCard>
                </li>
              ))}
            </ul>
          )}
        </div>

      </div>
    </div>
  )
}