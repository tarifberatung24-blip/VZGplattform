"use client"

import Link from "next/link"

export function WorkspaceSwitcher({
  locale,
  personal,
  agency,
  personalActive,
  agencyActive,
}: {
  locale: "bg" | "de"
  personal: string
  agency: string
  personalActive: boolean
  agencyActive: boolean
}) {
  const copy = locale === "de"
    ? { personal: "Personal", agency: "Agency", add: "Workspace hinzufügen" }
    : { personal: "Лично", agency: "Агенция", add: "Добави workspace" }

  return (
    <div className="px-3 pt-3">
      <div className="mb-3 flex h-10 items-center justify-between px-1">
        <span className="truncate text-[13px] font-bold tracking-[0.08em] text-stone-900">HORIZON by VZG</span>
        <button
          type="button"
          aria-label={copy.add}
          title={copy.add}
          className="flex size-8 items-center justify-center rounded-full border border-stone-200 bg-white/80 text-lg text-stone-700 transition-[transform,background-color] active:translate-y-px active:bg-stone-100"
        >
          +
        </button>
      </div>
      <div className="grid grid-cols-2 rounded-2xl border border-white/70 bg-white/55 p-1">
        <Link href={personal} className={`flex h-9 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-colors ${personalActive ? "bg-[#7A1C32] text-white shadow-sm" : "text-stone-600 hover:text-stone-950"}`}>
          <span className="size-2 rounded-full bg-[#9E2440]" />
          {locale === "de" ? "Personal" : "Лично"}
        </Link>
        <Link href={agency} className={`flex h-9 items-center justify-center gap-2 rounded-xl text-xs font-bold transition-colors ${agencyActive ? "bg-[#7A1C32] text-white shadow-sm" : "text-stone-600 hover:text-stone-950"}`}>
          <span className="size-2 rounded-full bg-stone-400" />
          {locale === "de" ? "Agency" : "Агенция"}
        </Link>
      </div>
    </div>
  )
}
