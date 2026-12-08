import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { PrintButton } from "@/components/welcome-desk/manager/print-button"
import { displayName } from "@/components/welcome-desk/manager/types"
import { isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { createClient } from "@/lib/supabase/server"
import { localizedLoginPath } from "@/lib/supabase/auth-routing"
import { checklistDocumentLabels } from "@/lib/welcome-desk/checklist"
import { statusLabel, stepShortLabel } from "@/lib/welcome-desk/pilot-copy"
import { payrollCopyFor } from "@/lib/welcome-desk/payroll-copy"
import { loadPayrollSummary } from "@/lib/welcome-desk/payroll-server"

export const dynamic = "force-dynamic"

export const metadata = { robots: { index: false, follow: false } }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Printable payroll handoff summary for one case. Server-rendered from the
 * same summary as the API; authorization is the Welcome Desk case check, so a
 * person outside the case organization gets a 404. Contains no Steuer-ID,
 * SV-Nummer or IBAN values because HORIZON does not store them.
 */
export default async function PayrollHandoffPrintPage({ params }: { params: Promise<{ locale: string; caseId: string }> }) {
  const { locale: raw, caseId } = await params
  const locale: Locale = isLocale(raw) ? raw : "bg"
  if (!UUID.test(caseId)) notFound()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(localizedLoginPath(locale, `/${locale}/welcome-desk/standort/handoff/${caseId}`))

  const result = await loadPayrollSummary(supabase, user.id, caseId)
  if (result.kind === "unavailable") throw new Error("Welcome Desk payroll summary could not be loaded")
  if (result.kind !== "ok") notFound()
  const summary = result.summary

  const copy = payrollCopyFor(locale)
  const lang = locale === "bg" ? "bg" : "de"
  const steps = stepShortLabel[lang] ?? stepShortLabel.de
  const statuses = lang === "bg" ? statusLabel.bg : statusLabel.de
  const dateTime = new Intl.DateTimeFormat(lang === "bg" ? "bg-BG" : "de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" })
  const dateOnly = new Intl.DateTimeFormat(lang === "bg" ? "bg-BG" : "de-DE", { dateStyle: "medium", timeZone: "UTC" })
  const day = (value: string | null) => (value ? dateOnly.format(new Date(`${value.slice(0, 10)}T00:00:00Z`)) : "—")
  const staff = new Map(summary.staff.map((row) => [row.userId, row.displayName || `${copy.staffFallback} · ${row.role}`]))

  return (
    <main className="mx-auto max-w-3xl bg-white p-8 text-slate-900 print:max-w-none print:p-0">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <Link href={`/${locale}/welcome-desk/standort`} className="text-sm text-slate-500 hover:text-slate-900">{copy.back}</Link>
        <PrintButton label={copy.printButton} />
      </div>

      <h1 className="text-xl font-semibold">{copy.printTitle}</h1>
      <dl className="mt-4 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
        <dt className="text-slate-500">{copy.printWorker}</dt>
        <dd>{displayName(summary.title)}</dd>
        <dt className="text-slate-500">{copy.printSite}</dt>
        <dd>{summary.institution ?? "—"}</dd>
        <dt className="text-slate-500">{copy.printStart}</dt>
        <dd>{day(summary.startDate)}</dd>
        <dt className="text-slate-500">{copy.printStatus}</dt>
        <dd>{summary.handoff ? copy.handedOff : summary.readiness.ready ? copy.ready : copy.notReady}</dd>
        {summary.handoff ? (
          <>
            <dt className="text-slate-500">{copy.handedOffBy}</dt>
            <dd>{summary.handoff.handedOffByName || copy.staffFallback}</dd>
            <dt className="text-slate-500">{copy.handedOffAt}</dt>
            <dd>{dateTime.format(new Date(summary.handoff.handedOffAt))}</dd>
          </>
        ) : null}
      </dl>

      <table className="mt-6 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-300">
            <th className="py-2 pr-3 font-medium">{copy.printStep}</th>
            <th className="py-2 pr-3 font-medium">{copy.printStatus}</th>
            <th className="py-2 pr-3 font-medium">{copy.dueDate}</th>
            <th className="py-2 pr-3 font-medium">{copy.assignee}</th>
            <th className="py-2 font-medium">{copy.printUpdated}</th>
          </tr>
        </thead>
        <tbody>
          {summary.steps.map((step) => (
            <tr key={step.key} className="border-b border-slate-100 align-top">
              <td className="py-2 pr-3">
                <div>{steps[step.key] ?? step.key}</div>
                <div className="text-xs text-slate-500">
                  {copy.printPapers}: {step.documents.map((key) => checklistDocumentLabels[key as keyof typeof checklistDocumentLabels]?.[lang] ?? key).join(", ")}
                </div>
              </td>
              <td className="py-2 pr-3">
                {statuses[step.status] ?? step.status}
                {step.overdue ? <span className="ml-1 text-red-700">· {copy.overdue}</span> : null}
              </td>
              <td className="py-2 pr-3">{day(step.dueDate)}</td>
              <td className="py-2 pr-3">{step.assigneeId ? staff.get(step.assigneeId) ?? copy.staffFallback : "—"}</td>
              <td className="py-2">{step.updatedAt ? dateTime.format(new Date(step.updatedAt)) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {!summary.handoff ? <p className="mt-4 text-sm text-slate-500">{copy.printNotHandedOff}</p> : null}
      <p className="mt-6 border-t border-slate-200 pt-3 text-xs text-slate-500">{copy.printNoIdentifiers}</p>
    </main>
  )
}
