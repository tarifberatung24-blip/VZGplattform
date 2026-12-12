"use client"

import { type ReactNode, useState } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

import { Cookie, ShieldCheck } from "lucide-react"
import { cookieNoticeCopy } from "@/components/horizon/cookie-notice-copy"
import { LanguageSwitcher } from "@/components/language-switcher"
import { NotificationMailbox } from "@/components/layout/notification-mailbox"
import { WorkspaceSwitcher } from "@/components/saas-shell/WorkspaceSwitcher"
import { AiSearch } from "@/components/search/ai-search"
import { LightAppShell } from "@/components/ui/app-shell"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { TooltipProvider } from "@/components/ui/tooltip"
import { openCookieSettings } from "@/lib/cookies/consent"
import { isKintexWorkspacePath } from "@/lib/kintex-navigation"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath, stripLocale } from "@/lib/i18n/routing"
import { AGENCY_VIEW } from "@/lib/welcome-desk/workspace-access"

/**
 * The one authenticated HORIZON workspace shell.
 *
 * — Workspace routes: the light glass shell (`LightAppShell`) with a 250px
 *   sidebar, a compact header and main content, with no public marketing chrome.
 * — Everything else: children only. The public Layer 0 shell in app/layout.tsx
 *   supplies its own header and footer, and the public site is untouched.
 *
 * `kintex-workspace` is kept as the CSS scope: globals.css styles `.paper`,
 * `.kintex-panel` and friends relative to it, so removing it would strip styling
 * from the authenticated workspace pages. `.horizon-light` (on the shell root)
 * is nested inside it, so the light theme's tokens win for the shell subtree.
 *
 * Authorization and data loading stay in the pages; this file is chrome only.
 */
export function WorkspaceShell({ children, showAdminLink = false }: { children: ReactNode; showAdminLink?: boolean }) {
  const pathname = usePathname() ?? "/"
  const view = useSearchParams()?.get("view")
  const activePath = stripLocale(pathname)
  // The agency tab is shown for layout only; every agency route re-checks the
  // membership on the server (see lib/welcome-desk/workspace-access).
  const agencyActive = activePath.startsWith("/welcome-desk") || (activePath === "/dashboard" && view === AGENCY_VIEW)

  if (!isKintexWorkspacePath(pathname)) {
    return <>{children}</>
  }

  return (
    <TooltipProvider delay={0}>
      <div className="kintex-workspace">
        <SkipToContent />
        <LightAppShell
          mainId="workspace-content"
          search={<WorkspaceSearch />}
          headerActions={<HelpMenu />}
          notifications={<NotificationMailbox variant="icon" />}
          navExtra={
            <>
              {showAdminLink ? <AdminConsoleLink /> : null}
              <WorkspaceSwitcher agencyActive={agencyActive} />
            </>
          }
          sidebarFooter={<WorkspaceSettings />}
        >
          {children}
        </LightAppShell>
      </div>
    </TooltipProvider>
  )
}

/** Keyboard users land here first; the target is the `<main>` of the shell. */
function SkipToContent() {
  const { t } = useLanguage()
  return (
    <a href="#workspace-content" className="kintex-skip">
      {t.appShell.skipToContent}
    </a>
  )
}

/**
 * The sidebar search is the existing AI search, not a decorative input: the
 * trigger opens the same dialog the workspace header used to own.
 */
function WorkspaceSearch() {
  return (
    <AiSearch className="h-11 w-full justify-start gap-2 rounded-full border border-[color:var(--glass-border)] bg-white/50 px-4 text-sm font-medium text-[color:var(--text-muted)] shadow-none backdrop-blur-[20px] hover:bg-white/70 hover:text-[color:var(--text)]" />
  )
}

/** Language and privacy live in the sidebar, so the phone sheet keeps them too. */
function WorkspaceSettings() {
  const { locale } = useLanguage()
  const cookieLabel = cookieNoticeCopy[locale].settingsLink

  return (
    <div className="space-y-1">
      <div className="px-1 pb-1">
        <LanguageSwitcher className="border-[color:var(--glass-border)] bg-white/50" />
      </div>
      <button
        type="button"
        onClick={openCookieSettings}
        className="flex min-h-11 w-full items-center gap-3 rounded-full px-3.5 text-sm font-semibold text-[color:var(--text-muted)] transition-colors duration-200 hover:bg-white/60 hover:text-[color:var(--text)]"
      >
        <Cookie className="size-[18px] shrink-0" aria-hidden="true" />
        <span className="truncate">{cookieLabel}</span>
      </button>
    </div>
  )
}

/** Only rendered for an admin, and only inside the workspace. */
function AdminConsoleLink() {
  const { locale, t } = useLanguage()
  return (
    <Link
      href={localizedPath("/admin", locale)}
      className="mt-2 flex min-h-11 items-center gap-3 rounded-full px-3.5 text-sm font-semibold text-[color:var(--text-muted)] transition-colors duration-200 hover:bg-white/60 hover:text-[color:var(--text)]"
    >
      <ShieldCheck className="size-[18px] shrink-0" aria-hidden="true" />
      <span className="truncate">{t.appShell.adminConsole}</span>
    </Link>
  )
}

/**
 * Top-right help menu of the workspace shell. Holds the assistant (guide) and
 * the forum — the destinations that used to crowd the sidebar.
 */
function HelpMenu() {
  const { locale, t } = useLanguage()
  const [open, setOpen] = useState(false)

  const items = [
    { label: t.help.assistant, href: localizedPath("/guide", locale) },
    { label: t.help.forum, href: localizedPath("/forum", locale) },
  ]

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        aria-label={t.help.title}
        className="grid size-10 place-items-center rounded-full border border-[color:var(--glass-border)] bg-white/40 text-[color:var(--text)] transition-colors duration-200 hover:bg-white/70"
        onClick={() => setOpen(true)}
      >
        <span className="text-[13px] font-bold" aria-hidden="true">
          ?
        </span>
      </button>
      <DialogContent className="p-4 sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-sm">{t.help.title}</DialogTitle>
        </DialogHeader>
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-md border border-transparent px-3 py-2 text-sm font-medium transition-colors hover:border-border hover:bg-secondary"
          >
            {item.label}
          </Link>
        ))}
      </DialogContent>
    </Dialog>
  )
}
