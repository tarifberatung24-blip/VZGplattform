import "server-only"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { describeSmtpConfig, readSmtpConfig, type SmtpConfigResult } from "@/lib/horizon/send/smtp-config"

export type WelcomeDeskNotificationKind =
  | "review_requested"
  | "review_decided"
  | "document_status"
  | "onboarding_status"
  | "checklist_reminder"
  | "deadline_reminder"

export type WelcomeDeskNotificationInput = {
  organizationId: string
  candidateId?: string | null
  recipientUserIds: string[]
  kind: WelcomeDeskNotificationKind
  title: string
  body: string
  payload?: Record<string, unknown>
  dedupeKey: string
}

export type NotificationDelivery = {
  inApp: { inserted: number; skipped: boolean }
  webhook: { sent: boolean; skipped: boolean }
  email: {
    sent: number
    skipped: boolean
    /**
     * `true` when e-mail was requested through the environment adapter but no
     * complete SMTP configuration exists — delivery is unavailable, not merely
     * skipped. A caller-supplied adapter (in-app only flows) never sets this.
     */
    unavailable?: boolean
  }
}

type WebhookAdapter = {
  send(input: { title: string; body: string; payload: Record<string, unknown>; kind: string }): Promise<boolean>
}

type EmailAdapter = {
  send(input: { toUserIds: string[]; subject: string; body: string }): Promise<number>
}

const noopWebhook: WebhookAdapter = { async send() { return false } }
const noopEmail: EmailAdapter = { async send() { return 0 } }

function env(name: string): string {
  return (process.env[name] ?? "").trim()
}

function webhookAdapterFromEnv(): WebhookAdapter {
  const url = env("WELCOME_DESK_WEBHOOK_URL")
  if (!url) return noopWebhook
  return {
    async send(input) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", ...(env("WELCOME_DESK_WEBHOOK_SECRET") ? { "x-welcome-desk-secret": env("WELCOME_DESK_WEBHOOK_SECRET") } : {}) },
          body: JSON.stringify({ type: "welcome_desk_notification", ...input, sentAt: new Date().toISOString() }),
          signal: AbortSignal.timeout(5000),
        })
        return res.ok
      } catch {
        return false
      }
    },
  }
}

/**
 * One shared SMTP configuration (lib/horizon/send/smtp-config.ts):
 * `HORIZON_SMTP_*` canonical, legacy `SMTP_*` as fallback. When it is not
 * configured, e-mail delivery is reported as unavailable (logged once per
 * process, then surfaced in the delivery result) instead of a silent no-op.
 */
let smtpUnavailableLogged = false

function logSmtpUnavailableOnce(result: SmtpConfigResult): void {
  if (smtpUnavailableLogged) return
  smtpUnavailableLogged = true
  console.warn("[welcome-desk-notifications] email delivery unavailable: SMTP is not configured", {
    detail: describeSmtpConfig(result),
  })
}

function smtpEmailAdapterFromEnv(): { adapter: EmailAdapter; unavailable: boolean } {
  const smtp = readSmtpConfig()
  if (!smtp.ok) {
    logSmtpUnavailableOnce(smtp)
    return { adapter: noopEmail, unavailable: true }
  }
  const config = smtp.config
  return {
    unavailable: false,
    adapter: {
      async send(input) {
        if (input.toUserIds.length === 0) return 0
        try {
          // Lazy import so builds/tests without SMTP config do not require transport.
          const nodemailer = await import("nodemailer") as unknown as { default?: { createTransport: (opts: unknown) => { sendMail: (msg: unknown) => Promise<unknown> } }; createTransport?: (opts: unknown) => { sendMail: (msg: unknown) => Promise<unknown> } }
          const createTransport = nodemailer.createTransport ?? nodemailer.default?.createTransport
          if (!createTransport) return 0
          const admin = createAdminClient()
          if (!admin) return 0
          const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
          const wanted = new Set(input.toUserIds)
          const emails = (users?.users ?? []).map((u) => ({ id: u.id, email: u.email })).filter((u) => wanted.has(u.id) && typeof u.email === "string" && u.email.includes("@"))
          if (emails.length === 0) return 0
          const transporter = createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            auth: config.auth,
            ...(config.heloName ? { name: config.heloName } : {}),
            requireTLS: !config.secure,
          })
          let sent = 0
          for (const recipient of emails) {
            await transporter.sendMail({ from: config.from, to: recipient.email, subject: input.subject, text: input.body })
            sent += 1
          }
          return sent
        } catch {
          return 0
        }
      },
    },
  }
}

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  return Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))
}

export async function dispatchWelcomeDeskNotification(
  input: WelcomeDeskNotificationInput,
  adapters?: { webhook?: WebhookAdapter; email?: EmailAdapter },
): Promise<NotificationDelivery> {
  const admin = createAdminClient()
  const webhook = adapters?.webhook ?? webhookAdapterFromEnv()
  const envEmail = adapters?.email ? null : smtpEmailAdapterFromEnv()
  const email = adapters?.email ?? envEmail!.adapter
  const result: NotificationDelivery = {
    inApp: { inserted: 0, skipped: false },
    webhook: { sent: false, skipped: false },
    email: { sent: 0, skipped: false, unavailable: envEmail?.unavailable ?? false },
  }

  // In-app notifications (idempotent by recipient+dedupe_key).
  if (!admin) {
    result.inApp.skipped = true
  } else {
    const rows = input.recipientUserIds.map((recipientUserId) => ({
      organization_id: input.organizationId,
      candidate_id: input.candidateId ?? null,
      recipient_user_id: recipientUserId,
      kind: input.kind,
      title: input.title.slice(0, 200),
      body: input.body.slice(0, 2000),
      payload: input.payload ?? {},
      dedupe_key: `${input.dedupeKey}:${recipientUserId}`.slice(0, 200),
    }))
    if (rows.length === 0) {
      result.inApp.skipped = true
    } else {
      const { data, error } = await admin.from("welcome_desk_notifications").upsert(rows as never[], { onConflict: "recipient_user_id,dedupe_key", ignoreDuplicates: true }).select("id")
      if (error) {
        result.inApp.skipped = isMissingTable(error)
      } else {
        result.inApp.inserted = (data ?? []).length
      }
    }
  }

  // Webhook (pluggable).
  if (webhook === noopWebhook) {
    result.webhook.skipped = true
  } else {
    result.webhook.sent = await webhook.send({ title: input.title, body: input.body, payload: input.payload ?? {}, kind: input.kind })
  }

  // Email (pluggable, no-op unless configured).
  if (email === noopEmail) {
    result.email.skipped = true
  } else {
    result.email.sent = await email.send({ toUserIds: input.recipientUserIds, subject: input.title, body: input.body })
  }

  return result
}

export async function listOrgAdminRecipients(organizationId: string): Promise<string[]> {
  const admin = createAdminClient()
  if (!admin) return []
  const { data } = await admin
    .from("organization_members")
    .select("user_id")
    .eq("organization_id", organizationId)
    .in("role", ["owner", "admin"])
  return [...new Set((data ?? []).map((row: { user_id: string }) => row.user_id).filter(Boolean))]
}
