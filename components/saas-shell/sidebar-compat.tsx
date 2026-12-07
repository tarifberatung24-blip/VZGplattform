"use client"

import * as React from "react"
import { useLanguage } from "@/lib/i18n/language-context"
import { cn } from "@/lib/utils"

type SidebarState = { state: "expanded" | "collapsed"; open: boolean; openMobile: boolean; isMobile: boolean; toggleSidebar: () => void }
const SidebarContext = React.createContext<SidebarState | null>(null)

export function useSidebar() {
  const value = React.useContext(SidebarContext)
  if (!value) throw new Error("useSidebar must be used within SidebarProvider")
  return value
}

export function SidebarProvider({ children, className, ...props }: React.ComponentProps<"div"> & { open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = React.useState(true)
  const value = React.useMemo<SidebarState>(() => ({ state: open ? "expanded" : "collapsed", open, openMobile: false, isMobile: false, toggleSidebar: () => setOpen((value) => !value) }), [open])
  return <SidebarContext.Provider value={value}><div data-slot="sidebar-wrapper" className={cn("flex min-h-svh w-full", className)} {...props}>{children}</div></SidebarContext.Provider>
}
export function Sidebar({ children, className, side = "left", ...props }: React.ComponentProps<"div"> & { side?: "left" | "right"; collapsible?: string; variant?: string }) {
  return <aside data-slot="sidebar" data-side={side} className={cn("hidden w-64 shrink-0 border-r border-border bg-sidebar md:flex", className)} {...props}>{children}</aside>
}
export function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return <main data-slot="sidebar-inset" className={cn("relative flex min-w-0 flex-1 flex-col", className)} {...props} />
}
export function SidebarTrigger({ className, onClick, children, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar()
  return <button type="button" data-sidebar="trigger" onClick={(event) => { onClick?.(event); toggleSidebar() }} className={cn("inline-flex size-9 items-center justify-center rounded-md", className)} {...props}>{children}</button>
}
export function SidebarRail({ className, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar()
  const { locale } = useLanguage()
  return <button type="button" aria-label={locale === "de" ? "Seitenleiste umschalten" : "Превключи страничната лента"} onClick={toggleSidebar} className={cn("hidden", className)} {...props} />
}
export function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) { return <div data-slot="sidebar-header" className={cn("flex flex-col gap-2 p-2", className)} {...props} /> }
export function SidebarContent({ className, ...props }: React.ComponentProps<"div">) { return <div data-slot="sidebar-content" className={cn("no-scrollbar flex min-h-0 flex-1 flex-col overflow-auto", className)} {...props} /> }
export function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) { return <div data-slot="sidebar-footer" className={cn("mt-auto flex flex-col gap-2 p-2", className)} {...props} /> }
export function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) { return <div className={cn("flex w-full flex-col p-2", className)} {...props} /> }
export function SidebarGroupContent({ className, ...props }: React.ComponentProps<"div">) { return <div className={cn("w-full", className)} {...props} /> }
export function SidebarGroupLabel({ className, ...props }: React.ComponentProps<"div">) { return <div className={cn("px-2 py-2 text-xs font-semibold text-muted-foreground", className)} {...props} /> }
export function SidebarGroupAction(props: React.ComponentProps<"button">) { return <button type="button" {...props} /> }
export function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) { return <ul className={cn("flex flex-col gap-1", className)} {...props} /> }
export function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) { return <li className={cn("relative", className)} {...props} /> }
export function SidebarMenuBadge({ className, ...props }: React.ComponentProps<"div">) { return <div className={cn("absolute right-2 top-1.5", className)} {...props} /> }
export function SidebarMenuSkeleton({ className, ...props }: React.ComponentProps<"div">) { return <div className={cn("h-8 rounded-md bg-muted", className)} {...props} /> }
export function SidebarSeparator({ className, ...props }: React.ComponentProps<"div">) { return <div className={cn("mx-2 h-px bg-border", className)} {...props} /> }
export function SidebarInput(props: React.ComponentProps<"input">) { return <input className={cn("h-9 rounded-md border px-3", props.className)} {...props} /> }

export function SidebarMenuButton({
  render,
  isActive,
  tooltip: _tooltip,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { render?: React.ReactElement; isActive?: boolean; tooltip?: unknown }) {
  void _tooltip
  const base = cn("flex h-10 w-full items-center gap-2 rounded-md px-3 text-sm hover:bg-accent", isActive && "bg-accent text-[#7A1C32]", className)
if (render) {
  const rendered = render as React.ReactElement<{ className?: string; children?: React.ReactNode }>
  return React.cloneElement(rendered, { className: cn(base, rendered.props.className), children })
}
  return <button type="button" data-active={isActive ? "true" : undefined} className={base} {...props}>{children}</button>
}

export function SidebarMenuAction(props: React.ComponentProps<"button">) { return <button type="button" {...props} /> }
export function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) { return <ul className={cn("flex flex-col", className)} {...props} /> }
export function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<"li">) { return <li className={cn(className)} {...props} /> }
export function SidebarMenuSubButton({ className, isActive, render, ...props }: React.ComponentProps<"a"> & { isActive?: boolean; render?: React.ReactElement }) {
  const base = cn("flex h-8 items-center rounded-md px-3 text-sm", isActive && "bg-accent", className)
  if (render) {
    const rendered = render as React.ReactElement<{ className?: string }>
    return React.cloneElement(rendered, { className: cn(base, rendered.props.className) })
  }
  return <a className={base} {...props} />
}
