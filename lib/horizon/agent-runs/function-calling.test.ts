import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { runAgentRunToolCycle } from "./function-calling"
import type { RuntimeProvider } from "../ai-connect/runtime"

const provider: RuntimeProvider = {
  id: "deepseek",
  baseUrl: "https://api.deepseek.com/v1",
  apiKey: "test-key",
  model: "deepseek-chat",
  protocol: "openai",
}

const input = {
  provider,
  system: "You are a case assistant.",
  prompt: "Summarize the case.",
  caseContext: {
    caseId: "case-123",
    documentIds: ["doc-1"],
    conversationLocale: "bg",
  },
  signal: new AbortController().signal,
}

function response(message: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify({ choices: [{ message }] }), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("Agent Runs DeepSeek function calling", () => {
  it("executes a Zod-validated registered tool and continues to the final answer", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({
        role: "assistant",
        content: null,
        tool_calls: [{
          id: "call-1",
          type: "function",
          function: { name: "get_case_context", arguments: '{"includeDocumentIds":true}' },
        }],
      }))
      .mockResolvedValueOnce(response({ role: "assistant", content: "The case has one document." }))

    const result = await runAgentRunToolCycle({ ...input, fetcher })
    expect(result).toBe("The case has one document.")
    expect(fetcher).toHaveBeenCalledTimes(2)
    const secondBody = JSON.parse(fetcher.mock.calls[1][1]?.body as string)
    expect(secondBody.messages.at(-1)).toMatchObject({
      role: "tool",
      tool_call_id: "call-1",
      content: JSON.stringify({
        caseId: "case-123",
        conversationLocale: "bg",
        documentIds: ["doc-1"],
      }),
    })
  })

  it("rejects malformed tool arguments before dispatch", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      role: "assistant",
      content: null,
      tool_calls: [{
        id: "call-1",
        type: "function",
        function: { name: "get_case_context", arguments: '{"includeDocumentIds":"yes"}' },
      }],
    }))

    await expect(runAgentRunToolCycle({ ...input, fetcher })).rejects.toThrow("AI_TOOL_ARGUMENTS_INVALID")
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it("rejects unknown tool names instead of dispatching model-supplied functions", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      role: "assistant",
      content: null,
      tool_calls: [{
        id: "call-1",
        type: "function",
        function: { name: "delete_customer", arguments: "{}" },
      }],
    }))

    await expect(runAgentRunToolCycle({ ...input, fetcher })).rejects.toThrow("AI_TOOL_NOT_ALLOWED")
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it("stops after the configured tool-round limit", async () => {
    const fetcher = vi.fn().mockImplementation(() => response({
      role: "assistant",
      content: null,
      tool_calls: [{
        id: `call-${fetcher.mock.calls.length}`,
        type: "function",
        function: { name: "get_case_context", arguments: "{}" },
      }],
    }))

    await expect(runAgentRunToolCycle({ ...input, fetcher })).rejects.toThrow("AI_TOOL_ROUND_LIMIT")
    expect(fetcher).toHaveBeenCalledTimes(4)
  })

  it("does not leak provider response details", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("secret provider detail", { status: 401 }))
    await expect(runAgentRunToolCycle({ ...input, fetcher })).rejects.toThrow("AI_PROVIDER_REQUEST_FAILED")
  })
})
