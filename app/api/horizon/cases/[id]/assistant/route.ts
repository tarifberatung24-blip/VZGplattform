import { z } from "zod"
import { createCaseEngine } from "@/lib/horizon/case"
import { buildCaseAssistantSystemPrompt } from "@/lib/horizon/ai/prompt"
import { provenance } from "@/lib/horizon/ai/registry"
import { streamHorizonAssistant } from "@/lib/horizon/ai-connect/runtime"
import { checkRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"
export const maxDuration = 30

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

  // Provider selection happens only after authentication, validation and case ownership.
  try {
    const result = await streamHorizonAssistant({
      system: buildCaseAssistantSystemPrompt(context.data),
      messages: parsed.data.messages,
      signal: request.signal,
    })

    return new Response(result.stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "x-horizon-prompt-version": provenance("caseAssistant").promptVersion,
        "x-horizon-provider": result.provider,
        "x-horizon-model": result.model,
      },
    })
  } catch (error) {
    const code = error instanceof Error && /^(AI_PROVIDER_[A-Z_]+|AI_CREDENTIAL_[A-Z_]+)$/.test(error.message)
      ? error.message
      : "AI_PROVIDER_REQUEST_FAILED"
    const status = code === "AI_PROVIDER_NOT_CONFIGURED" ? 503 : 502
    return Response.json({ code }, { status, headers: { "Cache-Control": "no-store" } })
  }
}