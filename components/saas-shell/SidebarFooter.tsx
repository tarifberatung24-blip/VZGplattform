"use client"

import { LogOut } from "lucide-react"

export function SidebarFooter({
  label,
  collapsed,
}: {
  label: string
  collapsed: boolean
}) {
  return (
    <div className="mt-auto border-t border-white/70 px-3 py-3">
      <div className={`flex items-center ${collapsed ? "justify-center" : "gap-3"}`}>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#7A1C32] text-xs font-bold text-white">
          HV
        </div>
        {!collapsed ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-stone-900">HORIZON</p>
            <p className="truncate text-xs text-stone-500">VZG CONSULT</p>
          </div>
        ) : null}
        {!collapsed ? (
          <form action="/auth/logout" method="post">
            <button type="submit" title={label} aria-label={label} className="flex size-9 items-center justify-center rounded-xl text-stone-500 transition-[transform,background-color] hover:bg-white/80 active:translate-y-px">
              <LogOut className="size-[18px]" aria-hidden="true" />
            </button>
          </form>
        ) : null}
      </div>
    </div>
  )
}
