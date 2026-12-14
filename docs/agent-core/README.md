# HORIZON AI Agent Core (AC-1)

Phase AC-1 of the "AI Agent Core" milestone (docs/plan/BUILD_PLAN_PROMPTS.md). Stacked on PR #350
(`feat/agent-runs-deepseek-tool-router`), which added DeepSeek, Groq and Cerebras to the
ai-connect provider registry. This branch reuses that registry and the Agent Runs Engine instead of
building a parallel stack.

## Architecture

```
Control Tower glass panel ── "Асистент / Assistent" section (components/agent-core/agent-chat-panel.tsx)
        │  POST /api/horizon/agent/chat  {send | handoff | confirm | reject}
        ▼
app/api/horizon/agent/chat/route.ts   flag 404 · session 401 · own conversation 403 · 400 · 429 · budget 503
        │
        ├─ router      lib/horizon/ai-connect/runtime.ts  resolveToolCallingProvider()  (deepseek | xai | cerebras | mock)
        │              lib/horizon/ai-connect/tool-calling.ts  OpenAI-compatible fetch client + mock, usage reader
        │              lib/horizon/ai-connect/pricing.ts   typed price table per provider, USD/EUR cost
        │              lib/horizon/ai-connect/data-guard.ts real data never to DeepSeek/xAI/Cerebras
        │
        ├─ planner loop lib/horizon/agent-runs/tool-loop.ts  LLM proposes, max 4 steps, budget check per call,
        │                                                     automatic escalation
        ├─ executor     lib/horizon/agent-runs/tools/         schema (zod) → safety policy → permission → handler;
        │                                                     write actions = draft + explicit confirmation; audit
        └─ memory       lib/agent-core/store.ts               Supabase tables (migration, NOT applied) or memory fallback
                        lib/agent-core/profiles.ts            agent profiles (one generic "horizon_assistant")
                        lib/agent-core/redact.ts              GDPR minimisation + output guard
```

### The LLM is a planner only
The model answers in text or proposes tool calls. It never acts. Every proposal goes through
`executeProposal` (lib/horizon/agent-runs/tools/index.ts):

1. profile allow-list (`allowedActions`);
2. JSON parse and strict zod schema;
3. the existing safety policy `evaluateHorizonAgentOperation` (lib/horizon/agent/safety.ts): every action
   names its operation (`read_case`, `draft_content`, `request_human_review`);
4. permission against the caller's session and conversation (owner, status `active`);
5. the handler. Read actions return aggregates only (`sanitizeForModel`). Rejections go back to the model.

### State-changing actions need the user's confirmation
`propose_provider_switch` only writes a draft (`agent_action_requests`, status `pending_confirmation`,
payload = tariff id + sha256 content hash). The chat shows Confirm / Reject. `confirmAction` checks owner,
conversation, status (once only) and the hash, then calls the **sandbox adapter**
(`lib/horizon/agent-runs/tools/switch-adapter.ts`), which only returns a `SANDBOX-…` reference. No real
provider switch and no external call exist in this phase. Every proposal, execution, confirmation,
rejection and handoff is written to `audit_events` (ids and codes only).

### Human escalation
The conversation is handed off (status `handed_off` + audit event `agent.handoff_requested`, staff-visible
via the service role) when the user asks (button or the planner's `request_human_handoff`), or automatically
when the planner proposes two invalid/denied actions in one turn, its reply fails the output guard, or it has
not answered after 4 steps. After a handoff the route no longer calls the LLM (409 `AGENT_HANDED_OFF`).

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `FEATURE_AGENT_CORE` | off | `1` turns the chat route and the Control Tower section on; otherwise 404. |
| `AGENT_LLM_PROVIDER` | `deepseek` | `deepseek`, `xai`, `cerebras` or `mock`. Falls back to `HORIZON_AI_ROUTING_PROVIDER` when that names one of the three. |
| `AGENT_LLM_API_KEY` | – | Key override. Otherwise the encrypted ai-connect vault, then `DEEPSEEK_API_KEY` / `XAI_API_KEY` / `CEREBRAS_API_KEY`. |
| `AGENT_LLM_BASE_URL` | registry | e.g. `https://api.deepseek.com`; https only (localhost http allowed). |
| `AGENT_LLM_MODEL` | registry | DeepSeek default `deepseek-flash` (`deepseek-chat`/`deepseek-reasoner` retired 2026-07-24). |
| `AGENT_BUDGET_EUR` | `10` | App-side hard cap of cumulative LLM spend; checked before every call. |
| `AGENT_USD_EUR_RATE` | `0.95` | USD→EUR for cost figures. |
| `HORIZON_AI_SYNTHETIC_DATA_ONLY` | off | `1` declares an environment with synthetic/test data only. Without it, DeepSeek/xAI/Cerebras are refused for any real data (chat, Agent Runs, case assistant). |

## Memory and persistence
Migration `supabase/migrations/20261214230000_agent_core_memory.sql` (+ rollback, + RLS test
`supabase/tests/rls/agent_core_memory.sql`) — **not applied to any real database**. Tables:
`agent_conversations` (status, handoff, token/cost totals via trigger), `agent_messages` (redacted history),
`agent_usage` (one row per LLM call; service role writes only), `agent_action_requests` (drafts),
`agent_client_profiles` (synthetic advisory fields only). Until it is applied, `openAgentStore` detects the
missing tables and uses process memory; the API answers `persistence: "memory"` and the UI says so.

## Cost (stays within €15/month, no new paid service)
Prices (USD / 1M tokens, PEAK, checked 2026-12-14): DeepSeek `deepseek-flash` 0.006 cache hit · 0.30 input ·
1.20 output (off-peak is half); xAI `grok-4.7` 2.00 / 6.00; Cerebras `gpt-oss-120b` 0.35 / 0.75.
Mock estimate: about 1,500 tokens and **≈ €0.0005 per conversation** with DeepSeek Flash, i.e. about
20,000 conversations for €10. Usage (prompt, completion, cache-hit tokens) is read from every API `usage`
field and stored per call and per conversation. Two caps: the app-side `AGENT_BUDGET_EUR` (default 10) and
DeepSeek's **prepaid balance** — top up only €10 so the provider side can never bill more.

## GDPR boundaries
- No customer or worker personal data to an external LLM. DeepSeek, xAI and Cerebras have no DPA/ZDR here, so
  `data-guard.ts` refuses them unless `HORIZON_AI_SYNTHETIC_DATA_ONLY=1` (test/synthetic environments).
- User text is minimised before it is stored or sent (`redactForLlm`: e-mails, links, IBANs, long numbers).
- Tool results to the model are aggregates only: numbers, booleans and enum tokens (`sanitizeForModel`);
  no names, documents or contract text.
- The model's reply may not introduce links, e-mails, phone/account numbers (`checkAgentOutput`); a failing
  reply escalates to a human. User text is never logged.

## Sector modules (later phases)
A sector adds a profile (`lib/agent-core/profiles.ts`) and its actions (`lib/horizon/agent-runs/tools/actions.ts`)
with an operation from the safety policy; the loop, executor, memory, budget and escalation stay unchanged.
AC-2 energy tariffs will replace the sandbox catalogue with real tariff data (separate decision); AC-3 real
estate adds listings/viewings/leads tools and a broker dashboard; AC-4 packages the core behind an API.

Colibri (github.com/JustVugg/colibri) was evaluated: it is a local inference engine, not an API gateway, so it
does not fit the API-only plan; because it is OpenAI-compatible the same client could point to it later.

## Synthetic harness
`lib/agent-core/synthetic.test.ts`: 8 scripted conversations with fake users and data (chat + memory, deadlines,
energy profile, tariff list, switch confirm, switch reject, human handoff, out-of-scope). Runs with the mock in
`pnpm test`. Live: `AGENT_SYNTHETIC_LIVE=1 DEEPSEEK_API_KEY=… pnpm exec vitest run lib/agent-core/synthetic.test.ts`
(hard cap €0.40). It prints tokens and cost per conversation, the average and the total.
