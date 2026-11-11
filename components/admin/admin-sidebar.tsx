"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { adminIcons } from "./admin-icons"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { adminCopy } from "@/lib/admin/ui-copy"
import { ADMIN_NAV, ADMIN_NAV_GROUPS, isAdminNavActive } from "@/lib/admin/nav"
import type { AdminLocale } from "@/lib/admin/locale"
import { localizedPath, stripLocale } from "@/lib/i18n/routing"

/**
 * The admin rail. Deliberately separate from the customer workspace sidebar: the two
 * audiences share nothing, and mixing them would put admin destinations in front of
 * every signed-in customer.
 *
 * `collapsible="icon"` gives the desktop rail an icon-only state; below `md` the
 * sidebar primitive renders the same tree as a drawer. One navigation source
 * (lib/admin/nav.ts) drives every viewport, so there is nothing to keep in sync.
 *
 * Marked `data-admin-chrome` so the workspace shell can recognise and stand aside.
 */
export function AdminSidebar({ locale }: { locale: AdminLocale }) {
  const pathname = usePathname() ?? "/"
  const active = stripLocale(pathname)
  const copy = adminCopy(locale)

  return (
    <Sidebar collapsible="icon" aria-label={copy.brand} data-admin-chrome>
      <SidebarHeader>
        <Link
          href={localizedPath("/admin", locale)}
          className="flex h-10 min-w-0 items-center gap-2 px-2 group-data-[collapsible=icon]:hidden"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
            H
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {copy.eyebrow}
            </span>
            <span className="block truncate text-sm font-bold">{copy.brand}</span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {ADMIN_NAV_GROUPS.map((group) => {
          const items = ADMIN_NAV.filter((item) => item.group === group)
          if (items.length === 0) return null
          return (
            <SidebarGroup key={group}>
              <SidebarGroupLabel>{copy.navGroups[group]}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const Icon = adminIcons[item.id]
                    const current = isAdminNavActive(active, item.href)
                    return (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton
                          isActive={current}
                          tooltip={copy.nav[item.id]}
                          render={
                            <Link
                              href={localizedPath(item.href, locale)}
                              aria-current={current ? "page" : undefined}
                            />
                          }
                        >
                          <Icon aria-hidden="true" />
                          <span>{copy.nav[item.id]}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={copy.backToApp}
              render={<Link href={localizedPath("/dashboard", locale)} />}
            >
              <ArrowLeft aria-hidden="true" />
              <span>{copy.backToApp}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
