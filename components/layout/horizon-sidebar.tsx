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
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { LayoutDashboard, FileText, WalletCards, Receipt, UserRound } from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { NotificationMailbox } from "@/components/layout/notification-mailbox"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath, stripLocale } from "@/lib/i18n/routing"
import { isDestinationActive } from "@/lib/navigation/horizon-nav"

/**
 * The authenticated desktop navigation, simplified to six items plus exit:
 * Start, Documents & Mail, Contracts & SCHUFA, Taxes & Power of Attorney,
 * Messages (with unread badge) and Profile. Help destinations (assistant,
 * forum, learning center) live in the top-right help menu instead of the
 * sidebar. The admin entry stays in its own group and is only shown to admins.
 */
const workspaceItems: readonly {
  id: string
  href: string
  labelKey:
    | "dashboard"
    | "documentsLetters"
    | "contractsSchufa"
    | "taxesVollmacht"
    | "profile"
  Icon: LucideIcon
}[] = [
  { id: "dashboard", href: "/dashboard", labelKey: "dashboard", Icon: LayoutDashboard },
  { id: "documents", href: "/documents", labelKey: "documentsLetters", Icon: FileText },
  { id: "contracts", href: "/vertraege", labelKey: "contractsSchufa", Icon: WalletCards },
  { id: "taxes", href: "/steuer", labelKey: "taxesVollmacht", Icon: Receipt },
  { id: "profile", href: "/profil", labelKey: "profile", Icon: UserRound },
]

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
              {workspaceItems.slice(0, 4).map((item) => {
                const Icon = item.Icon
                const itemLabel = t.navItems[item.labelKey]
                const current = isDestinationActive(active, item.href)
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={current}
                      tooltip={itemLabel}
                      render={
                        <Link
                          href={localizedPath(item.href, locale)}
                          aria-current={current ? "page" : undefined}
                        />
                      }
                    >
                      <Icon aria-hidden="true" />
                      <span>{itemLabel}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
              <NotificationMailbox label={t.navItems.messages} />
              {workspaceItems.slice(4).map((item) => {
                const Icon = item.Icon
                const itemLabel = t.navItems[item.labelKey]
                const current = isDestinationActive(active, item.href)
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={current}
                      tooltip={itemLabel}
                      render={
                        <Link
                          href={localizedPath(item.href, locale)}
                          aria-current={current ? "page" : undefined}
                        />
                      }
                    >
                      <Icon aria-hidden="true" />
                      <span>{itemLabel}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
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
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <form action="/auth/logout" method="post">
              <SidebarMenuButton type="submit" tooltip={t.nav.logout}>
                <LogOut aria-hidden="true" />
                <span>{t.nav.logout}</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
