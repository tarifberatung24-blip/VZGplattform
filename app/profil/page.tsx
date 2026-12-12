import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { ProfileForm } from "@/components/finance/profile-form"
import { isJourneyRecordingEnabled } from "@/lib/journey/recording"
import { requestLocale } from "@/lib/i18n/server-locale"
import { GlassCard, AccentCard, Badge } from "@/components/ui/desk"

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login")
  const [{ data: profile }, recordingEnabled, locale] = await Promise.all([
    supabase.from("profiles").select("employment_status,household_size,monthly_income,monthly_fixed_costs,completeness").eq("id", user.id).maybeSingle(),
    isJourneyRecordingEnabled(user.id),
    requestLocale(),
  ])
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6">
      <GlassCard className="p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--text)] mb-4">
          {t.profile.title}
        </h1>
        <p className="text-[color:var(--text-muted)] mb-6">{t.profile.description}</p>
        <AccentCard className="p-6 space-y-4">
          <form onSubmit={(e) => {
            e.preventDefault()
            const supabase = createClient()
            const filled = Object.values(form).filter(Boolean).length
            ;(async () => {
              const { error } = await supabase.from("profiles").upsert({
                id: user.id,
                employment_status: form.employment_status || null,
                household_size: form.household_size ? Number(form.household_size) : null,
                monthly_income: form.monthly_income ? Number(form.monthly_income) : null,
                monthly_fixed_costs: form.monthly_fixed_costs ? Number(form.monthly_fixed_costs) : null,
                completeness: filled * 25,
                updated_at: new Date().toISOString()
              })
              setMessage(error ? t.profile.saveError : t.profile.saved)
            })()
          }}>
            <div className="space-y-3">
              <Label htmlFor="employment_status">{t.profile.employment}</Label>
              <Input
                id="employment_status"
                value={form.employment_status}
                onChange={(e) => setForm({ ...form, employment_status: e.target.value })}
                placeholder={t.profile.employmentPlaceholder}
                className="mt-2"
              />
              <Label htmlFor="household_size">{t.profile.household}</Label>
              <Input
                id="household_size"
                type="number"
                min="1"
                value={form.household_size}
                onChange={(e) => setForm({ ...form, household_size: e.target.value })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Label htmlFor="monthly_income">{t.profile.income}</Label>
                <Input
                  id="monthly_income"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.monthly_income}
                  onChange={(e) => setForm({ ...form, monthly_income: e.target.value })}
                />
                <Label htmlFor="monthly_fixed_costs">{t.profile.fixedCosts}</Label>
                <Input
                  id="monthly_fixed_costs"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.monthly_fixed_costs}
                  onChange={(e) => setForm({ ...form, monthly_fixed_costs: e.target.value })}
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground" aria-live="polite">{message}</p>
                <Button type="submit">
                  <Save className="mr-2 h-4 w-4" /> {t.profile.save}
                </Button>
              </div>
            </div>
          </form>
        </AccentCard>
        <JourneyRecordingCard initialEnabled={recordingEnabled} locale={locale} />
      </GlassCard>
    </div>
  )
}
