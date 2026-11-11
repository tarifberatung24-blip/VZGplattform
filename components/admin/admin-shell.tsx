"use client"

import type { ReactNode } from "react"

import { AdminCommand, useCommandOpen } from "./admin-command"
import { AdminSidebar } from "./admin-sidebar"
import { AdminTopBar } from "./admin-topbar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import type { AdminLocale } from "@/lib/admin/locale"

/**
 * The desktop shell for the whole `/admin` subtree: a collapsible rail, a sticky top
 * bar and the command palette. The server layout renders this around every admin page
 * except the editor, which is a full-screen surface and stays chromeless.
 *
 * The customer workspace shell is deliberately not reused: the two audiences and their
 * navigation models have nothing in common.
 */
export function AdminShell({ locale, email, children }: { locale: AdminLocale; email: string; children: ReactNode }) {
  const [commandOpen, setCommandOpen] = useCommandOpen()

  return (
    <SidebarProvider className="bg-background text-foreground" data-admin-chrome>
      <AdminSidebar locale={locale} />
      <SidebarInset className="min-h-svh min-w-0">
        <AdminTopBar locale={locale} email={email} onOpenCommand={() => setCommandOpen(true)} />
        <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1">{children}</div>
      </SidebarInset>
      <AdminCommand locale={locale} open={commandOpen} onOpenChange={setCommandOpen} />
    </SidebarProvider>
  )
}
