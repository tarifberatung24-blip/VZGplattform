import "server-only"

import { z } from "zod"
import type { RuntimeProvider } from "../ai-connect/runtime"

const caseContextArgs = z.object({
  includeDocumentIds: z.boolean().default(false),
}).strict()

const TOOL_NAME = "get_case_context"
const MAX_TOOL_ROUNDS = 4

type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool"
  content: string | null
  tool_call_id?: string
  tool_calls?: Array<{
    id: string
    type: "function"
    function: { name: string; arguments: string }
  }>
}

type CaseToolContext = {
  caseId: string
  documentIds: string[]
  conversationLocale: string
}

type ToolCycleInput = {
  provider: RuntimeProvider
  system: string
  prompt: string
  caseContext: CaseToolContext
  signal: AbortSignal
  fetcher?: typeof fetch
}

const toolDefinition = {
  type: "function",
  function: {
    name: TOOL_NAME,
    description: "Retrieve the already-authorized case metadata for the current run. Does not access external systems or change data.",
    parameters: {
      type: "object",
      properties: {
        includeDocumentIds: { type: "boolean", description: "Whether to include the case's document identifiers." },
      },
      additionalProperties: false,
    },
  },
} as const

function safeToolResult(context: CaseToolContext, args: z.infer<typeof caseContextArgs>) {
  return {
    caseId: context.caseId,
    conversationLocale: context.conversationLocale,
    ...(args.includeDocumentIds ? { documentIds: context.documentIds } : {}),
  }
}

/**
 * OpenAI-compatible function-calling cycle used by Agent Runs. Every call is
 * validated with Zod and dispatched through this closed registry; model-supplied
 * names never become arbitrary function or URL execution.
 */
export async function runAgentRunToolCycle(input: ToolCycleInput): Promise<string> {
  const fetcher = input.fetcher ?? fetch
  const endpoint = `${input.provider.baseUrl.replace(/\/+$/, "")}/chat/completions`
  const messages: ChatMessage[] = [
    { role: "system", content: input.system },
    { role: "user", content: input.prompt },
  ]

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${input.provider.apiKey}`,
      },
      body: JSON.stringify({
        model: input.provider.model,
        messages,
        tools: [toolDefinition],
        tool_choice: "auto",
        temperature: 0.1,
        max_tokens: 900,
      }),
      signal: input.signal,
    })
    if (!response.ok) throw new Error("AI_PROVIDER_REQUEST_FAILED")

    const payload = await response.json() as {
      choices?: Array<{
        finish_reason?: string
        message?: ChatMessage
      }>
    }
    const message = payload.choices?.[0]?.message
    if (!message) throw new Error("AI_PROVIDER_RESPONSE_INVALID")
    messages.push(message)

    const calls = message.tool_calls ?? []
    if (!calls.length) {
      const content = message.content?.trim()
      if (!content) throw new Error("AI_PROVIDER_RESPONSE_EMPTY")
      return content
    }

    if (calls.length > 4) throw new Error("AI_TOOL_CALL_LIMIT")
    for (const call of calls) {
      if (call.type !== "function" || call.function.name !== TOOL_NAME) {
        throw new Error("AI_TOOL_NOT_ALLOWED")
      }
      let rawArgs: unknown
      try {
        rawArgs = JSON.parse(call.function.arguments)
      } catch {
        throw new Error("AI_TOOL_ARGUMENTS_INVALID")
      }
      const parsed = caseContextArgs.safeParse(rawArgs)
      if (!parsed.success) throw new Error("AI_TOOL_ARGUMENTS_INVALID")
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(safeToolResult(input.caseContext, parsed.data)),
      })
    }
  }

  throw new Error("AI_TOOL_ROUND_LIMIT")
}
