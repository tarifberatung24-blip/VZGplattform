import { z } from "zod"
import { createCaseEngine } from "@/lib/horizon/case"
import { buildCaseAssistantSystemPrompt } from "@/lib/horizon/ai/prompt"
import { provenance } from "@/lib/horizon/ai/registry"
import { ProviderCallError } from "@/lib/horizon/ai-connect/provider-resilience"
import { streamHorizonAssistant } from "@/lib/horizon/ai-connect/runtime"
import { gateWelcomeDeskQuestion } from "@/lib/welcome-desk/pilot"
import { checkRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"
// One Hermes cold-start retry fits in ~25s. The stream itself may continue
// after the GPU is awake, so the route budget stays above that first wait.
export const maxDuration = 120

const messageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(30000),
  })
  .strict()

const requestSchema = z
  .object({
    messages: z.array(messageSchema).min(1).max(24),
  })
  .strict()

/**
 * P7 — case-scoped assistant.
 *
 * Answers inside one case, using the persistent case context rather than the
 * household document/contract stack. Ownership is enforced by the case engine:
 * `loadCaseContext` reads through the session client, so RLS and the `owner_id`
 * filter both apply and another user's case is indistinguishable from a missing
 * one.
 *
 * The route only explains and summarizes. It cannot approve, send, authorize or
 * calculate, because no such capability is exposed and the approval and send
 * paths are separate engines gated on a user-driven, hash-bound write.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: caseId } = await params

  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) {
    return Response.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  }

  const rate = checkRateLimit(`case-chat:user:${engine.userId}`, {
    limit: 30,
    windowMs: 10 * 60_000,
  })
  if (!rate.allowed) {
    return Response.json(
      { code: "RATE_LIMITED", retryAfter: rate.retryAfter },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    )
  }

  // The path id is authoritative. Accepting a case id in the body as well would
  // create two sources of truth for which case is being read.
  if (!z.string().uuid().safeParse(caseId).success) {
    return Response.json({ code: "CASE_NOT_FOUND" }, { status: 404 })
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ code: "INVALID_CHAT_REQUEST" }, { status: 400 })
  }

  const context = await engine.repository.loadCaseContext(caseId)
  if (context.error || !context.data) {
    // A case owned by someone else fails here exactly like a missing one, so the
    // response cannot be used to probe which case ids exist.
    return Response.json({ code: "CASE_NOT_FOUND" }, { status: 404 })
  }

  // Every user turn is classified, not only the last one: an out-of-scope request
  // placed in an earlier turn must not reach the model through the history (audit M2).
  const userTurns = parsed.data.messages.filter((message) => message.role === "user")
  const gates = userTurns.map((message) => gateWelcomeDeskQuestion({
    title: context.data?.title ?? "",
    module: context.data?.scopeModule,
    question: message.content,
    language: context.data?.conversationLocale,
  }))
  const gate = gates.at(-1) ?? gateWelcomeDeskQuestion({ title: context.data.title, module: context.data.scopeModule, question: "", language: context.data.conversationLocale })
  const refused = gates.find((candidate) => candidate.apply && !candidate.allow)
  if (refused && refused.apply && !refused.allow) {
    return new Response(refused.text, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "x-horizon-disclosure-lang": refused.language,
        "x-horizon-scope": refused.outcome,
      },
    })
  }
  // In the scoped (Welcome Desk) assistant, client-supplied assistant turns are not
  // trusted: they could carry injected "answers". Only the user's own turns are forwarded.
  const forwarded = gate.apply ? userTurns : parsed.data.messages

  const system = gate.apply && gate.allow
    ? `${buildCaseAssistantSystemPrompt(context.data)}\n\n${gate.disclosure}\nThema: ${gate.topic}. Erklaere nur das Verwaltungsverfahren. Keine Rechtsberatung, keine Steuerberatung, keine Auswahl und keine Berechnung.`
    : buildCaseAssistantSystemPrompt(context.data)

  // Provider selection happens only after authentication, validation and case ownership.
  try {
    const result = await streamHorizonAssistant({
      system,
      messages: forwarded,
      signal: request.signal,
    })

    const headers: Record<string, string> = {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "x-horizon-prompt-version": provenance("caseAssistant").promptVersion,
      "x-horizon-provider": result.provider,
      "x-horizon-model": result.model,
    }
    if (result.notice) headers["x-horizon-provider-notice"] = result.notice
    if (gate.apply) headers["x-horizon-disclosure-lang"] = gate.language
    return new Response(result.stream, { headers })
  } catch (error) {
    const known = error instanceof ProviderCallError
      || (error instanceof Error && /^(AI_PROVIDER_[A-Z0-9_]+|AI_CREDENTIAL_[A-Z0-9_]+)$/.test(error.message))
    const code = known && error instanceof Error ? error.message : "AI_PROVIDER_REQUEST_FAILED"
    const retryAfter = error instanceof ProviderCallError ? error.retryAfterSeconds : null
    const status = code === "AI_PROVIDER_NOT_CONFIGURED" || code === "AI_PROVIDER_WARMING" || code === "AI_PROVIDER_NOT_PROVISIONED"
      ? 503
      : 502
    const headers: Record<string, string> = { "Cache-Control": "no-store" }
    if (code === "AI_PROVIDER_WARMING" && retryAfter != null) headers["Retry-After"] = String(retryAfter)
    return Response.json({ code }, { status, headers })
  }
}