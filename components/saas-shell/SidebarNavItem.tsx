"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import type { LucideIcon } from "lucide-react"

export function SidebarNavItem({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
  badge,
}: {
  href: string
  label: string
  icon: LucideIcon
  active: boolean
  collapsed: boolean
  badge?: number
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? label : undefined}
      className="relative flex h-12 w-full items-center px-2"
    >
      {active ? (
        <motion.span
          layoutId="active-glass-tab"
          transition={{ type: "spring", stiffness: 420, damping: 38 }}
          className="absolute -right-2 inset-y-1 left-0 rounded-l-[20px] bg-white shadow-[0_8px_24px_rgba(71,27,39,0.10)]"
        />
      ) : null}
      <motion.span
        whileTap={{ scale: 0.97 }}
        className={`relative z-10 flex min-w-0 flex-1 items-center ${collapsed ? "justify-center" : "gap-3 px-2"} ${
          active ? "text-[#7A1C32]" : "text-stone-600 hover:text-stone-950"
        }`}
      >
        <Icon className="size-[18px] shrink-0" aria-hidden="true" />
        {!collapsed ? <span className="truncate text-[14px] font-semibold">{label}</span> : null}
        {badge && badge > 0 && !collapsed ? (
          <span className="ml-auto flex min-w-5 items-center justify-center rounded-full bg-[#7A1C32] px-1.5 py-0.5 text-[11px] font-bold text-white">
            {badge > 99 ? "99+" : badge}
          </span>
        ) : null}
      </motion.span>
    </Link>
  )
}
