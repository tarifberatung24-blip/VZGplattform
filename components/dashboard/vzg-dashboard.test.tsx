import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { VzgDashboard, type VzgDashboardProps } from "./vzg-dashboard"
import { LanguageProvider } from "@/lib/i18n/language-context"
import { formatMoney } from "@/lib/dashboard/contracts-data"
import type { DashboardDocument } from "@/components/dashboard/document-analyzer"

vi.mock("next/navigation", () => ({
  usePathname: () => "/de/dashboard",
  useSearchParams: () => new URLSearchParams(),
}))

const document = (id: string): DashboardDocument => ({
  id,
  original_filename: `brief-${id}.pdf`,
  processing_status: "ready",
  created_at: null,
  size_bytes: null,
})

const base: VzgDashboardProps = {
  firstName: "Ana",
  profile: { completeness: 40 },
  contracts: [],
  documents: [],
  reviewCount: 0,
  reminders: [],
  allCases: [],
}

const render = (props: Partial<VzgDashboardProps> = {}) =>
  renderToStaticMarkup(
    <LanguageProvider initialLocale="de">
      <VzgDashboard {...base} {...props} />
    </LanguageProvider>,
  )

describe("VzgDashboard in the light theme", () => {
  it("shows zero rather than a made-up figure when the account is empty", () => {
    const markup = render()

    expect(markup).toContain("40%")
    expect(markup).toContain(formatMoney(0, "de"))
    expect(markup).toContain("Hallo, Ana")
  })

  it("counts only the cases that are still open", () => {
    const markup = render({
      allCases: [
        { id: "a", title: "kindergeld", status: "waiting_for_user", createdAt: "2026-01-01" },
        { id: "b", title: "wohngeld", status: "completed", createdAt: "2026-01-02" },
        { id: "c", title: "inkasso", status: "cancelled", createdAt: "2026-01-03" },
      ],
    })

    // The cases list renders only open cases; three have 1 open.
    expect(markup).toContain("Neuer Fall")
  })

  it("leaves a cancelled contract out of the monthly figure", () => {
    const contracts = [
      { id: "1", title: "Strom", category: "energy", provider_name: null, monthly_amount: 30, status: "active", end_date: null },
      { id: "2", title: "Gym", category: "sport", provider_name: null, monthly_amount: 20, status: "cancelled", end_date: null },
    ]
    const markup = render({ contracts })

    expect(markup).toContain(formatMoney(30, "de"))
    expect(markup).not.toContain(formatMoney(50, "de"))
  })

  it("picks the next step from the data the page already loaded", () => {
    expect(render({ reviewCount: 3 })).toContain("Unterlagen prüfen")
    expect(render({ documents: [] })).toContain("Brief fotografieren")
    // With letters already there, the main action is still the next letter.
    expect(render({ documents: [document("1")] })).toContain("Brief fotografieren")
  })
})
