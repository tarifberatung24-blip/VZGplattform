"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LogOut, ShieldCheck } from "lucide-react"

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
import { navIcons } from "@/components/navigation/nav-icons"
import { NotificationMailbox } from "@/components/layout/notification-mailbox"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath, stripLocale } from "@/lib/i18n/routing"
import { isDestinationActive, navGroups } from "@/lib/navigation/horizon-nav"

/**
 * The authenticated desktop navigation. Both the grouped items and their labels come from
 * lib/navigation/horizon-nav.ts, the single navigation source of truth, which is guarded against
 * public destinations by lib/navigation/horizon-nav.test.ts.
 */
export function HorizonSidebar({ showAdminLink = false }: { showAdminLink?: boolean } = {}) {
  const pathname = usePathname() ?? "/"
  const { locale, t } = useLanguage()
  const active = stripLocale(pathname)
  const de = locale === "de"

  return (
    <Sidebar collapsible="icon" aria-label={de ? "Hauptnavigation" : "Основна навигация"}>
      <SidebarHeader>
        {/* The real wordmark only. The old "V" tile was a placeholder, not part of the brand. */}
        <div className="flex h-10 items-center px-2 group-data-[collapsible=icon]:hidden">
          <span role="img" aria-label="Horizon by VZG" className="logo-mask h-5 w-auto text-foreground" />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <NotificationMailbox />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {showAdminLink ? (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip={de ? "Admin-Konsole" : "Админ конзола"}
                    render={<Link href={localizedPath("/admin", locale)} />}
                  >
                    <ShieldCheck aria-hidden="true" />
                    <span>{de ? "Admin" : "Админ"}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
        {navGroups.map((group) => (
          <SidebarGroup key={group.id}>
            <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
              {t.navGroups[group.labelKey]}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = navIcons[item.id]
                  const label = t.navItems[item.labelKey]
                  const current = isDestinationActive(active, item.href)
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={current}
                        tooltip={label}
                        render={
                          <Link
                            href={localizedPath(item.href, locale)}
                            aria-current={current ? "page" : undefined}
                          />
                        }
                      >
                        <Icon aria-hidden="true" />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <form action="/auth/logout" method="post">
              <SidebarMenuButton type="submit" tooltip={de ? "Abmelden" : "Изход"}>
                <LogOut aria-hidden="true" />
                <span>{de ? "Abmelden" : "Изход"}</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
