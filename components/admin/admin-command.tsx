"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Command } from "cmdk"

import { adminIcons } from "./admin-icons"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { adminCopy } from "@/lib/admin/ui-copy"
import { ADMIN_NAV, ADMIN_NAV_GROUPS } from "@/lib/admin/nav"
import type { AdminLocale } from "@/lib/admin/locale"
import { localizedPath } from "@/lib/i18n/routing"

/**
 * The desktop command palette. Every admin destination is reachable by name, and it is
 * the primary way to move between sections once the rail is collapsed to icons.
 *
 * It navigates with `router.push`; it never fetches, so a section's own server gate
 * still runs on arrival.
 */
export function AdminCommand({ locale, open, onOpenChange }: { locale: AdminLocale; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const copy = adminCopy(locale)

  const go = (href: string) => {
    onOpenChange(false)
    router.push(localizedPath(href, locale))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] max-w-[min(40rem,calc(100%-2rem))] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[min(40rem,calc(100%-2rem))]"
      >
        <DialogTitle className="sr-only">{copy.shellSearch}</DialogTitle>
        <Command label={copy.shellSearch} className="bg-popover text-popover-foreground">
          <Command.Input
            autoFocus
            placeholder={copy.shellSearchPlaceholder}
            className="h-12 w-full border-b border-border bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground"
          />
          <Command.List className="max-h-[min(24rem,60vh)] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
              {copy.shellSearchEmpty}
            </Command.Empty>
            {ADMIN_NAV_GROUPS.map((group) => {
              const items = ADMIN_NAV.filter((item) => item.group === group)
              if (items.length === 0) return null
              return (
                <Command.Group
                  key={group}
                  heading={copy.navGroups[group]}
                  className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground"
                >
                  {items.map((item) => {
                    const Icon = adminIcons[item.id]
                    return (
                      <Command.Item
                        key={item.id}
                        value={`${copy.nav[item.id]} ${item.href}`}
                        onSelect={() => go(item.href)}
                        className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-muted-foreground data-[selected=true]:bg-secondary data-[selected=true]:text-foreground"
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{copy.nav[item.id]}</span>
                      </Command.Item>
                    )
                  })}
                </Command.Group>
              )
            })}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}

/** Wires ⌘K / Ctrl-K. Kept separate so the palette itself stays a plain component. */
export function useCommandOpen() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return [open, setOpen] as const
}
