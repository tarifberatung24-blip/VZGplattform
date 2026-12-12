import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { SettingRow } from "@/lib/admin/settings"
import { GlassCard, AccentCard } from "@/components/ui/desk"

/** Which variables are present. The value is never read, so it cannot be shown. */
export function SettingsView({ locale, rows }: { locale: AdminLocale; rows: SettingRow[] }) {
  const copy = adminCopy(locale)
  return (
    <GlassCard className="p-6">
      <AccentCard className="p-4 border-b border-border pb-4">
        <h1 className="text-xl font-semibold tracking-tight">{copy.settingsTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.settingsSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.settingsNote}</p>
      </AccentCard>
      <div className="paper mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2 font-semibold">{copy.value}</th>
              <th className="px-3 py-2 font-semibold">{copy.dataStatus}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-border/60 last:border-0">
                <td className="px-3 py-2 font-mono text-xs">{row.key}</td>
                <td className="px-3 py-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${row.set ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>
                    {row.set ? copy.settingsSet : copy.settingsMissing}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </GlassCard>
  )
}