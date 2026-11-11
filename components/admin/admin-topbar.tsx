"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ChevronRight, LogOut, Moon, Search, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { adminCopy } from "@/lib/admin/ui-copy"
import { adminSectionFor } from "@/lib/admin/nav"
import type { AdminLocale } from "@/lib/admin/locale"
import { locales, localizedPath, stripLocale } from "@/lib/i18n/routing"

/**
 * The desktop top bar. Carries the rail toggle, the command palette entry, the
 * current section as a breadcrumb, the theme and language switches, and the account
 * menu. It is the only place the admin console offers these controls, because the
 * public header is withheld for the whole `/admin` subtree.
 */
export function AdminTopBar({ locale, email, onOpenCommand }: { locale: AdminLocale; email: string; onOpenCommand: () => void }) {
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const copy = adminCopy(locale)
  const path = stripLocale(pathname)
  const section = adminSectionFor(path)
  const { resolvedTheme, setTheme } = useTheme()
  // `resolvedTheme` is undefined during the server render, so the icon is chosen only
  // after mount — otherwise the server and client disagree on which icon to show.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const isDark = mounted && resolvedTheme === "dark"

  const switchLocale = (next: AdminLocale) => {
    if (next === locale) return
    router.push(localizedPath(path === "/" ? "/admin" : path, next))
  }

  return (
    <header
      data-admin-chrome
      className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur sm:px-4"
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2">
        <SidebarTrigger aria-label={copy.shellToggleSidebar} />
        <nav aria-label={copy.brand} className="flex min-w-0 items-center gap-1.5 text-sm">
          <span className="hidden text-muted-foreground sm:inline">{copy.shellHome}</span>
          <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground sm:inline" aria-hidden="true" />
          <span className="truncate font-semibold">{copy.nav[section.id]}</span>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenCommand}
            aria-label={copy.shellSearch}
            className="hidden h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary md:inline-flex"
          >
            <Search className="size-4" aria-hidden="true" />
            <span>{copy.shellSearch}</span>
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[0.65rem] font-medium">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={onOpenCommand}
            aria-label={copy.shellSearch}
            className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:hidden"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={isDark ? copy.shellThemeLight : copy.shellThemeDark}
            title={isDark ? copy.shellThemeLight : copy.shellThemeDark}
            className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {isDark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </button>

          <div role="group" aria-label={copy.shellLanguage} className="hidden items-center rounded-md border border-border p-0.5 text-xs sm:inline-flex">
            {locales.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => switchLocale(l)}
                aria-pressed={locale === l}
                className={`min-h-7 rounded px-2.5 py-1 font-semibold uppercase transition-colors ${
                  locale === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={copy.shellAccount}
                  className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                />
              }
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {email.slice(0, 1).toUpperCase()}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="truncate">{copy.shellSignedInAs}</DropdownMenuLabel>
              <div className="px-1.5 pb-1 text-sm font-medium text-foreground">
                <span className="block truncate" title={email}>{email}</span>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<a href={localizedPath("/dashboard", locale)} />}>
                {copy.backToApp}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  const form = document.createElement("form")
                  form.method = "post"
                  form.action = "/auth/logout"
                  document.body.appendChild(form)
                  form.submit()
                }}
              >
                <LogOut aria-hidden="true" />
                {copy.shellLogout}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}