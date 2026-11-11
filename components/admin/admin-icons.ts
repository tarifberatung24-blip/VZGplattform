import {
  Activity,
  ScrollText,
  ShieldCheck,
  LayoutDashboard,
  Users,
  MessagesSquare,
  PenLine,
  type LucideIcon,
} from "lucide-react"

import type { AdminNavId } from "@/lib/admin/nav"

/** Presentation only. The destination list lives in lib/admin/nav.ts. */
export const adminIcons: Record<AdminNavId, LucideIcon> = {
  overview: LayoutDashboard,
  logs: ScrollText,
  agents: Activity,
  security: ShieldCheck,
  users: Users,
  forum: MessagesSquare,
  editor: PenLine,
}
