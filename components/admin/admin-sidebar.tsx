"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { adminIcons } from "./admin-icons"
import { adminCopy } from "@/lib/admin/ui-copy"
import { ADMIN_NAV, ADMIN_NAV_GROUPS, isAdminNavActive } from "@/lib/admin/nav"
import type { AdminLocale } from "@/lib/admin/locale"
import { localizedPath, stripLocale } from "@/lib/i18n/routing"

/**
 * The admin sidebar. Deliberately separate from the customer workspace sidebar:
 * the two audiences share nothing, and mixing them would put admin destinations in
 * front of every signed-in customer.
 *
 * Marked `data-admin-chrome` so the workspace shell can recognise and stand aside.
 */
export function AdminSidebar({ locale }: { locale: AdminLocale }) {
  const pathname = usePathname() ?? "/"
  const active = stripLocale(pathname)
  const copy = adminCopy(locale)

  return (
    <nav
      aria-label={copy.brand}
      data-admin-chrome
      className="hidden w-60 shrink-0 border-r border-border bg-background md:block"
    >
      <div className="sticky top-0 flex h-svh flex-col">
        <div className="flex h-14 items-center border-b border-border px-4">
          <Link href={localizedPath("/admin", locale)} className="min-w-0">
            <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {copy.eyebrow}
            </span>
            <span className="block truncate text-sm font-bold">{copy.brand}</span>
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          {ADMIN_NAV_GROUPS.map((group) => {
            const items = ADMIN_NAV.filter((item) => item.group === group)
            if (items.length === 0) return null
            return (
              <div key={group} className="mb-5">
                <p className="px-2 pb-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {copy.navGroups[group]}
                </p>
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = adminIcons[item.id]
                    const current = isAdminNavActive(active, item.href)
                    return (
                      <li key={item.id}>
                        <Link
                          href={localizedPath(item.href, locale)}
                          aria-current={current ? "page" : undefined}
                          className={`flex items-center gap-2.5 rounded-sm px-2 py-2 text-sm font-medium transition-colors ${
                            current ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                          }`}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{copy.nav[item.id]}</span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
        <div className="border-t border-border p-3">
          <Link
            href={localizedPath("/dashboard", locale)}
            className="flex items-center gap-2 rounded-sm px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
          >
            <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
            {copy.backToApp}
          </Link>
        </div>
      </div>
    </nav>
  )
}

/** Mobile top bar: the same destinations as a horizontal scroll strip. */
export function AdminMobileNav({ locale }: { locale: AdminLocale }) {
  const pathname = usePathname() ?? "/"
  const active = stripLocale(pathname)
  const copy = adminCopy(locale)
  return (
    <nav aria-label={copy.brand} data-admin-chrome className="border-b border-border bg-background md:hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <span className="text-sm font-bold">{copy.brand}</span>
        <Link href={localizedPath("/dashboard", locale)} className="text-xs font-medium text-muted-foreground">
          {copy.backToApp}
        </Link>
      </div>
      <ul className="flex gap-2 overflow-x-auto px-4 pb-3">
        {ADMIN_NAV.map((item) => {
          const current = isAdminNavActive(active, item.href)
          return (
            <li key={item.id} className="shrink-0">
              <Link
                href={localizedPath(item.href, locale)}
                aria-current={current ? "page" : undefined}
                className={`block whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${
                  current ? "bg-secondary text-foreground" : "text-muted-foreground"
                }`}
              >
                {copy.nav[item.id]}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
