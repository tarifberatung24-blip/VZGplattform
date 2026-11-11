import {
  Activity,
  BarChart3,
  Bot,
  CreditCard,
  Database,
  HeartPulse,
  LayoutDashboard,
  Mail,
  MessagesSquare,
  Network,
  PenLine,
  Plug,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react"

import type { AdminNavId } from "@/lib/admin/nav"

/** Presentation only. The destination list lives in lib/admin/nav.ts. */
export const adminIcons: Record<AdminNavId, LucideIcon> = {
  overview: LayoutDashboard,
  platform: HeartPulse,
  logs: ScrollText,
  agents: Activity,
  ai: Bot,
  security: ShieldCheck,
  data: Database,
  analytics: BarChart3,
  integrations: Plug,
  connectors: Network,
  api: Webhook,
  emails: Mail,
  users: Users,
  forum: MessagesSquare,
  editor: PenLine,
  settings: Settings,
  commercial: CreditCard,
}
