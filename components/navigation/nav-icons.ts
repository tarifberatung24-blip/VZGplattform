import {
  Compass,
  FileWarning,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessagesSquare,
  LayoutGrid,
  BriefcaseBusiness,
  Receipt,
  ShieldCheck,
  TrendingUp,
  UserRound,
  WalletCards,
  type LucideIcon,
} from "lucide-react"

import type { NavDestinationId } from "@/lib/navigation/horizon-nav"

/** Presentation only. The destination list lives in lib/navigation/horizon-nav.ts. */
export const navIcons: Record<NavDestinationId, LucideIcon> = {
  controlTower: LayoutGrid,
  dashboard: LayoutDashboard,
  business: BriefcaseBusiness,
  sentinel: ShieldCheck,
  guide: Compass,
  documents: FileText,
  inkasso: FileWarning,
  schufa: TrendingUp,
  contracts: WalletCards,
  taxes: Receipt,
  education: GraduationCap,
  forum: MessagesSquare,
  profile: UserRound,
  security: ShieldCheck,
}
