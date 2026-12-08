"use client"

import { Printer } from "lucide-react"
import { Button } from "@/components/ui/button"

export function PrintButton({ label }: { label: string }) {
  return (
    <Button type="button" size="sm" variant="outline" onClick={() => window.print()} className="print:hidden">
      <Printer className="size-4" aria-hidden="true" />
      {label}
    </Button>
  )
}
