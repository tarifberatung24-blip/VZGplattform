import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { AgentRunService } from "./service"
import { AgentRunRepository } from "./repository"
import { executeApprovedRun } from "./execute-approved"
import { CHAT_PROVIDER_CATALOG } from "./chat-model"
import { createFakeDb, type FakeDb } from "./testing/fake-supabase"
import type { CaseEngineRepository } from "../case/repository"
import type { CaseContext } from "../ai/context"

const OWNER = "a0000000-0000-4000-8000-00000000000a"
const CASE = "a0000000-0000-4000-8000-0000000000c1"

type Stored = { id: string; role: "user" | "assistant"; content: string }

function makeCases(stored: Stored[]): CaseEngineRepository {
  return {
    loadCaseContext: async () => ({
      data: {
        caseId: CASE, module: "general", caseStatus: "collecting_data", title: "Jobcenter", intent: "explanation",
        institution: null, deadline: null, conversationLocale: "bg", outputLocale: "de", confirmedFacts: [],
        unconfirmedFacts: [], missingFactKeys: [], unconfirmedCriticalFactKeys: [], draftSummaries: [],
        documentCount: 0, documentIds: [], empty: true, servicePriorities: [], serviceNeedText: null,
      } satisfies CaseContext,
      error: null,
    }),
    listMessages: async () => ({ data: stored.map((m) => ({ ...m, caseId: CASE, locale: "bg", createdAt: "2026-12-15T10:00:00Z" })), error: null }),
    addMessage: async (_caseId: string, input: { role: "user" | "assistant"; content: string }) => {
      const message = { id: `m${stored.length + 1}`, role: input.role, content: input.content }
      stored.push(message)
      return { data: message, error: null }
    },
  } as unknown as CaseEngineRepository
}

const OBJECTIVE = "Получих писмо от Jobcenter със срок, какво да правя?"
const ENV = { HORIZON_CHAT_RUNS_ENABLED: "on" }

describe("executeApprovedRun", () => {
  let db: FakeDb
  let stored: Stored[]
  let service: AgentRunService
  let runId: string

  beforeEach(async () => {
    vi.stubEnv("HORIZON_BUILD_MODE", "on")
    // The box (and CI) may hold real provider keys: start from none.
    for (const name of ["AI_BASE_URL", "AI_API_KEY", "AI_MODEL", "OPENAI_API_KEY", "OPENAI_BASE_URL", "HORIZON_OPENAI_BASE_URL", "HORIZON_AI_PROVIDER_ORDER", "HORIZON_CHAT_AI_ALLOWED_HOSTS", ...CHAT_PROVIDER_CATALOG.flatMap((entry) => [entry.keyEnv, entry.modelEnv, ...(entry.baseEnv ? [entry.baseEnv] : [])])]) vi.stubEnv(name, "")
    vi.stubEnv("GROQ_API_KEY", "g-key")
    vi.stubEnv("CEREBRAS_API_KEY", "c-key")
    db = createFakeDb({ ownerId: OWNER })
    stored = [{ id: "m0", role: "user", content: OBJECTIVE }]
    service = new AgentRunService(new AgentRunRepository(db.client, OWNER), makeCases(stored), OWNER)
    const created = await service.createRun({ objective: OBJECTIVE, caseId: CASE, locale: "bg", idempotencyKey: "chat:t1" })
    runId = created.data!.run.id
    expect(created.data!.run.status).toBe("awaiting_approval")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  const approve = async () => {
    const decided = await service.decideRun({ runId, decision: "approve" })
    expect(decided.data!.run.status).toBe("running")
  }

  it("answers an approved run: one model call, the answer stored in the case, the run completed", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "Срокът е важен. Отговори навреме." } }] }), { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)
    await approve()

    const run = await executeApprovedRun(service, OWNER, runId, ENV)

    expect(run?.status).toBe("completed")
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions")
    const body = JSON.parse(String(init.body))
    expect(body.model).toBe("openai/gpt-oss-120b")
    expect(body.messages[0].role).toBe("system")
    expect(body.messages[0].content).toContain("Rechtsberatung")
    // The question is sent once, as the last turn.
    expect(body.messages.at(-1).role).toBe("user")
    expect(body.messages.filter((m: { content: string }) => m.content.includes(OBJECTIVE))).toHaveLength(1)

    const answer = stored.find((m) => m.role === "assistant")
    expect(answer?.content).toBe("Срокът е важен. Отговори навреме.")
    expect(run?.outputReferences).toEqual([{ kind: "assistant_message", id: answer!.id }])
    expect(db.tables.agent_steps).toHaveLength(1)
    // Which provider answered is recorded on the step, never a key.
    const output = JSON.stringify(db.tables.agent_steps[0].output_reference)
    expect(output).toContain('"provider":"groq"')
    expect(output).toContain("openai/gpt-oss-120b")
    expect(output).not.toContain("g-key")
  })

  it("falls through to the next provider when the first is out of quota", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      String(url).includes("groq")
        ? new Response("rate limited", { status: 429 })
        : new Response(JSON.stringify({ choices: [{ message: { content: "Отговор от Cerebras" } }] }), { status: 200 }),
    )
    vi.stubGlobal("fetch", fetchMock)
    await approve()
    const run = await executeApprovedRun(service, OWNER, runId, ENV)
    expect(run?.status).toBe("completed")
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(JSON.stringify(db.tables.agent_steps[0].output_reference)).toContain('"provider":"cerebras"')
  })

  it("fails visibly, without a fabricated answer, when no provider is configured", async () => {
    vi.stubEnv("GROQ_API_KEY", "")
    vi.stubEnv("CEREBRAS_API_KEY", "")
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    await approve()

    const run = await executeApprovedRun(service, OWNER, runId, ENV)

    expect(run?.status).toBe("failed")
    expect(run?.errorCode).toBe("ENGINE_NOT_CONFIGURED")
    expect(fetchMock).not.toHaveBeenCalled()
    expect(stored.some((m) => m.role === "assistant")).toBe(false)
  })

  it("marks the run failed when the provider errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 500 })))
    await approve()
    const run = await executeApprovedRun(service, OWNER, runId, ENV)
    expect(run?.status).toBe("failed")
    expect(run?.errorCode).toBe("STEP_OPERATION_FAILED")
  })

  it("does nothing while the data-protection gate is closed", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    await approve()
    const run = await executeApprovedRun(service, OWNER, runId, { HORIZON_CHAT_RUNS_ENABLED: "off" })
    expect(run).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
    expect((await service.runs.getRun(runId)).data?.status).toBe("running")
  })

  it("never runs a run that still waits for the approval", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    const run = await executeApprovedRun(service, OWNER, runId, ENV)
    expect(run?.status).toBe("awaiting_approval")
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
