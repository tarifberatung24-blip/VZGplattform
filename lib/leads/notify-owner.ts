/**
 * Best-effort owner notification for a new public lead.
 *
 * Reuses the HORIZON SMTP provider (HORIZON_SMTP_* env). The recipient is the
 * server-side env LEAD_NOTIFY_EMAIL; when it or SMTP is not configured this is a
 * silent no-op. It never throws and never delays the lead response by more than
 * a few seconds, so a mail outage cannot lose or fail a lead (already stored).
 */
const NOTIFY_TIMEOUT_MS = 8_000

type LeadForNotification = { name: string; email: string; message: string; locale: string; origin: string | null }

function oneLine(value: string, max: number): string {
  return value.replace(/[\r\n\u2028\u2029]+/g, " ").trim().slice(0, max)
}

export async function notifyOwnerOfLead(lead: LeadForNotification): Promise<"sent" | "skipped" | "failed"> {
  const to = (process.env.LEAD_NOTIFY_EMAIL ?? "").trim()
  if (!to || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) return "skipped"
  try {
    const { readSmtpConfig } = await import("@/lib/horizon/send/smtp-config")
    const config = readSmtpConfig()
    if (!config.ok) return "skipped"
    const { createSmtpProvider } = await import("@/lib/horizon/send/smtp-provider")
    const provider = createSmtpProvider(config)
    const body = [
      "Neue Anfrage über das Kontaktformular / Нов запитване от формата:",
      "",
      `Name: ${oneLine(lead.name, 120)}`,
      `E-Mail: ${oneLine(lead.email, 180)}`,
      `Locale: ${lead.locale}`,
      `Origin: ${oneLine(lead.origin ?? "-", 500)}`,
      "",
      lead.message,
    ].join("\n")
    const result = await Promise.race([
      provider.send({ to, subject: `Neue Pilot-Anfrage: ${oneLine(lead.name, 60)}`, body, attachments: [] }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), NOTIFY_TIMEOUT_MS)),
    ])
    return result?.status === "SENT" ? "sent" : "failed"
  } catch {
    return "failed"
  }
}
