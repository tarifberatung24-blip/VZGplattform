import {
  Activity,
  BarChart3,
  CreditCard,
  Database,
  LayoutDashboard,
  MessagesSquare,
  PenLine,
  Plug,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react"

import type { AdminNavId } from "@/lib/admin/nav"

/** Presentation only. The destination list lives in lib/admin/nav.ts. */
export const adminIcons: Record<AdminNavId, LucideIcon> = {
  overview: LayoutDashboard,
  logs: ScrollText,
  agents: Activity,
  security: ShieldCheck,
  data: Database,
  analytics: BarChart3,
  integrations: Plug,
  users: Users,
  forum: MessagesSquare,
  editor: PenLine,
  settings: Settings,
  commercial: CreditCard,
}
