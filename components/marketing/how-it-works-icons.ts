import type { ComponentType } from "react"
import { Building2, FileText, Landmark, ReceiptText, WalletCards } from "lucide-react"

import type { HowItWorksServiceId } from "./how-it-works-copy"

/** One icon per canonical door. The learning center and the catalogue share these ids. */
export const serviceIcons: Record<HowItWorksServiceId, ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  letter: FileText,
  institution: Building2,
  tax: ReceiptText,
  contract: WalletCards,
  company: Landmark,
}
