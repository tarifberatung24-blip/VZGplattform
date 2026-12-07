"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { motion } from "framer-motion"
import {
  LayoutDashboard,
  FileText,
  CircleCheck,
  Search,
  ShieldCheck,
  WalletCards,
  Receipt,
  UserRound,
  PanelLeftClose,
  PanelLeftOpen,
  BookOpen,
  MessageCircle,
} from "lucide-react"

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath, stripLocale } from "@/lib/i18n/routing"
import { isDestinationActive, navGroups, type NavDestinationId } from "@/lib/navigation/horizon-nav"
import { NotificationMailbox } from "@/components/layout/notification-mailbox"
import { SidebarNavItem } from "./SidebarNavItem"
import { SidebarFooter } from "./SidebarFooter"
import { WorkspaceSwitcher } from "./WorkspaceSwitcher"

const icons: Record<NavDestinationId, typeof LayoutDashboard> = {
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

export function GlassySidebar({ showAdminLink = false }: { showAdminLink?: boolean }) {
  const pathname = usePathname() ?? "/"
  const { locale, t } = useLanguage()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const activePath = stripLocale(pathname)
  const de = locale === "de"
  const searchLabel = de ? "Suchen" : "Търсене"

  const nav = (
    <div className="flex h-full min-h-0 flex-col">
      {!collapsed ? (
        <WorkspaceSwitcher
          locale={locale}
          personal={localizedPath("/dashboard", locale)}
          agency={localizedPath("/welcome-desk/standort", locale)}
          personalActive={!activePath.startsWith("/welcome-desk")}
          agencyActive={activePath.startsWith("/welcome-desk")}
        />
      ) : (
        <div className="flex h-[64px] items-center justify-center">
          <span className="text-sm font-black tracking-tight text-[#7A1C32]">HV</span>
        </div>
      )}

      <div className="px-3 py-3">
        <label className={`flex h-10 items-center rounded-2xl border border-white/80 bg-white/60 ${collapsed ? "justify-center" : "gap-2 px-3"}`}>
          <Search className="size-4 shrink-0 text-stone-500" aria-hidden="true" />
          {!collapsed ? (
            <>
              <input className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-stone-400" placeholder={searchLabel} />
              <span className="rounded-md border border-stone-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-stone-500">⌘K</span>
            </>
          ) : null}
        </label>
      </div>

      <nav aria-label={de ? "Hauptnavigation" : "Основна навигация"} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {navGroups.map((group) => (
          <div key={group.id} className="mb-2">
            {!collapsed ? (
              <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
                {t.navGroups[group.labelKey]}
              </p>
            ) : null}
            {group.items.map((item) => (
              <SidebarNavItem
                key={item.id}
                href={localizedPath(item.href, locale)}
                label={t.navItems[item.labelKey]}
                icon={icons[item.id]}
                active={isDestinationActive(activePath, item.href)}
                collapsed={collapsed}
              />
            ))}
          </div>
        ))}
        {showAdminLink ? (
          <SidebarNavItem
            href={localizedPath("/admin", locale)}
            label={de ? "Admin-Konsole" : "Админ конзола"}
            icon={ShieldCheck}
            active={activePath.startsWith("/admin")}
            collapsed={collapsed}
          />
        ) : null}
        <NotificationMailbox />
      </nav>
      <SidebarFooter label={t.nav.logout} collapsed={collapsed} />
    </div>
  )

  return (
    <>
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 280 }}
        transition={{ type: "spring", stiffness: 360, damping: 34 }}
        aria-label={de ? "Hauptnavigation" : "Основна навигация"}
        className="relative hidden h-[calc(100vh-24px)] shrink-0 flex-col overflow-hidden rounded-[28px] border border-white/80 bg-stone-100/85 shadow-[0_24px_64px_rgba(63,45,35,0.14)] backdrop-blur-xl md:sticky md:top-3 md:flex"
      >
        <div className="pointer-events-none absolute right-3 inset-y-4 w-1.5 rounded-full bg-white/95" />
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? (de ? "Seitenleiste ausklappen" : "Разгъни страничната лента") : (de ? "Seitenleiste einklappen" : "Свий страничната лента")}
          className="absolute right-[-2px] top-16 z-30 flex size-8 items-center justify-center rounded-full border border-stone-200 bg-white text-[#7A1C32] shadow-md transition-[transform,background-color] active:translate-y-px active:bg-stone-50"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
        {nav}
      </motion.aside>

      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label={de ? "Navigation öffnen" : "Отвори навигацията"}
        className="fixed bottom-20 left-4 z-40 flex size-12 items-center justify-center rounded-full border border-white/80 bg-stone-100/90 text-[#7A1C32] shadow-lg backdrop-blur-xl md:hidden"
      >
        <PanelLeftOpen className="size-5" />
      </button>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] p-0" aria-describedby={undefined}>
          <SheetTitle className="sr-only">HORIZON by VZG</SheetTitle>
          <SheetDescription className="sr-only">{de ? "Navigation" : "Навигация"}</SheetDescription>
          <div className="h-full">{nav}</div>
        </SheetContent>
      </Sheet>
    </>
  )
}
