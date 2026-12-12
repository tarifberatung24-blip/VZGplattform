"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Bell,
  BookOpen,
  CircleCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PanelLeftOpen,
  Receipt,
  Search,
  ShieldCheck,
  UserRound,
  WalletCards,
  type LucideIcon,
} from "lucide-react"

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { HorizonWordmark } from "@/components/brand/horizon-wordmark"
import { glassSurface } from "@/components/ui/desk"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath, stripLocale } from "@/lib/i18n/routing"
import { isDestinationActive, navGroups, type NavDestinationId } from "@/lib/navigation/horizon-nav"
import { initialsFromName } from "@/lib/ui/initials"
import { cn } from "@/lib/utils"

/**
 * The light workspace shell: a 250px glass sidebar and a glass top header.
 *
 * It is presentational. It reuses the canonical destination list
 * (`lib/navigation/horizon-nav.ts`) and the existing message catalogs, so no
 * route, link target or copy is invented here. Authorization and data loading
 * stay in the server pages that pass `children`.
 *
 * The `.horizon-light` class on the root (and on the portaled mobile sheet)
 * activates the design tokens from `app/globals.css`.
 */
const icons: Record<NavDestinationId, LucideIcon> = {
  controlTower: LayoutDashboard,
  dashboard: LayoutDashboard,
  guide: BookOpen,
  documents: FileText,
  inkasso: CircleCheck,
  schufa: ShieldCheck,
  contracts: WalletCards,
  taxes: Receipt,
  email: MessageCircle,
  vollmacht: ShieldCheck,
  forum: MessageCircle,
  profile: UserRound,
  security: ShieldCheck,
}

export type LightAppShellProps = {
  children: React.ReactNode
  /** First name of the signed-in person, for the greeting and the avatar. */
  firstName?: string | null
  /** Unread messages; the bell shows a count only when it is positive. */
  notificationCount?: number
  /** Part 2 connects the bell to the existing inbox. */
  onNotificationsClick?: () => void
  /** Replaces the decorative search pill with a working trigger (e.g. `AiSearch`). */
  search?: React.ReactNode
  /** Extra header controls, placed left of the bell (language, privacy, help). */
  headerActions?: React.ReactNode
  /** Replaces the placeholder bell with the real inbox control. */
  notifications?: React.ReactNode
  /** Rendered under the main navigation groups (the admin console link). */
  navExtra?: React.ReactNode
  /** Rendered above the logout button (language switcher, privacy settings). */
  sidebarFooter?: React.ReactNode
  /** Anchor target for the skip link. */
  mainId?: string
}

export function LightAppShell({
  children,
  firstName,
  notificationCount,
  onNotificationsClick,
  search,
  headerActions,
  notifications,
  navExtra,
  sidebarFooter,
  mainId = "workspace-content",
}: LightAppShellProps) {
  const { locale, t } = useLanguage()
  const pathname = usePathname() ?? "/"
  const activePath = stripLocale(pathname)
  const [mobileOpen, setMobileOpen] = useState(false)

  const name = typeof firstName === "string" && firstName.trim() ? firstName.trim() : null
  const initials = initialsFromName(name)
  const greeting = name ? `${t.dashboard.greeting}, ${name}` : t.dashboard.greeting
  const unread = typeof notificationCount === "number" && notificationCount > 0 ? notificationCount : 0

  const renderSidebar = () => (
    <div className="flex h-full min-h-0 flex-col gap-5">
      <div className="px-1">
        <Link
          href={localizedPath("/dashboard", locale)}
          className="inline-flex items-center text-[color:var(--text)]"
          aria-label={t.brand.name}
        >
          <HorizonWordmark className="text-[1.4rem]" />
        </Link>
      </div>

      {search ?? (
        <div
          role="search"
          className="flex h-11 items-center gap-2 rounded-full border border-[color:var(--glass-border)] bg-white/50 px-4 backdrop-blur-[20px]"
        >
          <Search className="size-4 shrink-0 text-[color:var(--text-muted)]" aria-hidden="true" />
          <input
            type="search"
            aria-label={t.appShell.search}
            placeholder={t.appShell.search}
            className="min-w-0 flex-1 bg-transparent text-sm text-[color:var(--text)] outline-none placeholder:text-[color:var(--text-muted)]"
          />
        </div>
      )}

      <nav aria-label={t.appShell.navigation} className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.id} className="mb-3">
            <p className="px-3 pt-2 pb-1.5 text-[10px] font-semibold tracking-[0.16em] text-[color:var(--text-muted)] uppercase">
              {t.navGroups[group.labelKey]}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isDestinationActive(activePath, item.href)
                const Icon = icons[item.id]
                return (
                  <li key={item.id}>
                    <Link
                      href={localizedPath(item.href, locale)}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-full px-3.5 text-sm font-semibold",
                        "transition-colors duration-200",
                        active
                          ? "bg-[var(--accent)] text-white"
                          : "text-[color:var(--text)] hover:bg-white/60 focus-visible:bg-white/60",
                      )}
                    >
                      <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">{t.navItems[item.labelKey]}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        {navExtra}
      </nav>

      <div className="space-y-2 border-t border-white/50 pt-3">
        {sidebarFooter}
        <form action="/auth/logout" method="post">
          <button
            type="submit"
            className="flex min-h-11 w-full items-center gap-3 rounded-full px-3.5 text-sm font-semibold text-[color:var(--text-muted)] transition-colors duration-200 hover:bg-white/60 hover:text-[color:var(--text)]"
          >
            <LogOut className="size-[18px] shrink-0" aria-hidden="true" />
            <span className="truncate">{t.nav.logout}</span>
          </button>
        </form>
      </div>
    </div>
  )

  return (
    <div className="horizon-light min-h-dvh p-3 sm:p-4">
      <div className="mx-auto flex w-full max-w-[1440px] items-start gap-4">
        <aside
          aria-label={t.appShell.navigation}
          className={cn(
            glassSurface,
            "sticky top-4 hidden h-[calc(100dvh-2rem)] w-[250px] shrink-0 flex-col rounded-[var(--radius)] p-4 md:flex",
          )}
        >
          {renderSidebar()}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <header
            className={cn(
              glassSurface,
              "flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] px-4 py-3 sm:px-5",
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={t.appShell.openNavigation}
                className="grid size-10 shrink-0 place-items-center rounded-full border border-[color:var(--glass-border)] bg-white/40 text-[color:var(--text)] transition-colors duration-200 hover:bg-white/70 md:hidden"
              >
                <PanelLeftOpen className="size-5" aria-hidden="true" />
              </button>
              <p className="truncate text-base font-semibold text-[color:var(--text)] sm:text-lg">{greeting}</p>
            </div>

            <div className="flex items-center gap-2">
              {headerActions}
              {notifications ?? (
                <button
                  type="button"
                  onClick={onNotificationsClick}
                  aria-label={t.appShell.notifications}
                  className="relative grid size-10 place-items-center rounded-full border border-[color:var(--glass-border)] bg-white/40 text-[color:var(--text)] transition-colors duration-200 hover:bg-white/70"
                >
                  <Bell className="size-5" aria-hidden="true" />
                  {unread > 0 ? (
                    <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-white">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  ) : null}
                </button>
              )}

              <Link
                href={localizedPath("/profil", locale)}
                aria-label={t.navItems.profile}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-bold text-white"
              >
                {initials || <UserRound className="size-5" aria-hidden="true" />}
              </Link>
            </div>
          </header>

          <main id={mainId} tabIndex={-1} className="min-w-0 flex-1 focus-visible:outline-none">
            {children}
          </main>
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="horizon-light w-[280px] p-4"
          aria-describedby={undefined}
        >
          <SheetTitle className="sr-only">{t.brand.name}</SheetTitle>
          <SheetDescription className="sr-only">{t.appShell.navigation}</SheetDescription>
          {renderSidebar()}
        </SheetContent>
      </Sheet>
    </div>
  )
}
