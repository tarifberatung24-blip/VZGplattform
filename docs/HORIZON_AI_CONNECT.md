# HORIZON AI CONNECT

Scope note: this is a provider-vault and Case Assistant integration reference, not a live PR
or deployment status report. Verify the current provider list and runtime behavior in
`lib/horizon/ai-connect/`, `lib/horizon/agent-runs/chat-model.ts`, and the active route
before changing or describing provider routing.

## Purpose

A single, admin-only control plane for discovering configured AI providers and checking connectivity. The Case Assistant now uses a server-side provider runtime rather than hard-coding Groq.

## Registered providers

| Provider | Runtime protocol | Configuration |
| --- | --- | --- |
| Ollama | Native chat NDJSON | `HORIZON_OLLAMA_BASE_URL`, optional `HORIZON_OLLAMA_API_KEY`, `HORIZON_OLLAMA_MODEL` |
| OpenAI | OpenAI-compatible SSE | `OPENAI_API_KEY`, optional `HORIZON_OPENAI_BASE_URL`, `OPENAI_MODEL` |
| Anthropic Claude | Messages SSE | `ANTHROPIC_API_KEY`, optional `HORIZON_ANTHROPIC_BASE_URL`, `ANTHROPIC_MODEL` |
| OpenRouter | OpenAI-compatible SSE | `OPENROUTER_API_KEY`, optional `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL` |
| Hermes Agent | OpenAI-compatible SSE | `HORIZON_HERMES_BASE_URL`, optional `HORIZON_HERMES_API_KEY`, `HORIZON_HERMES_MODEL` (default `hermes-4-14b`) |
| LM Studio | OpenAI-compatible SSE | `HORIZON_LM_STUDIO_BASE_URL`, optional `HORIZON_LM_STUDIO_API_KEY`, `HORIZON_LM_STUDIO_MODEL` |
| vLLM | OpenAI-compatible SSE | `HORIZON_VLLM_BASE_URL`, optional `HORIZON_VLLM_API_KEY`, `HORIZON_VLLM_MODEL` |
| Groq (legacy default) | OpenAI-compatible SSE | `GROQ_API_KEY`, optional `HORIZON_GROQ_BASE_URL` |

## Provider selection

Set `HORIZON_AI_ROUTING_PROVIDER` to exactly one of `groq`, `ollama`, `openai`, `anthropic`, `openrouter`, `hermes`, `lm-studio`, or `vllm`. If omitted, the runtime keeps `groq` as the backwards-compatible default.

Optional `HORIZON_AI_FALLBACK_PROVIDER` names a second configured provider. It is used only when the selected provider returns HTTP 401 or HTTP 503 whose body says the model is not provisioned. It is not used while a provider is warming up.

The runtime first resolves an enabled encrypted credential saved by the authorized admin in `horizon_ai_provider_credentials`, then falls back to the provider's server environment credential. The key is decrypted only in server memory and is never returned to the browser.

## Runtime behavior

- Case Assistant provider selection occurs only after authentication, input validation, rate limiting and case ownership checks.
- OpenAI-compatible streams, Anthropic Messages streams and Ollama NDJSON are normalized to the existing plain-text assistant stream.
- Response headers include provider, model and prompt version for provenance.
- Hermes (and only Hermes) treats HTTP 503 as a cold start when the body does not say `not provisioned`. The server waits for `Retry-After` (default 20s, cap 60s) and retries once inside a 25s budget, then returns `AI_PROVIDER_WARMING` with `Retry-After`. The case assistant shows a Bulgarian or German warming state and retries for up to five minutes. Streaming starts when the endpoint returns an OpenAI-compatible SSE body; the connect timeout does not abort that body.
- HTTP 401 becomes `AI_PROVIDER_UNAUTHORIZED`. HTTP 503 with `not provisioned` in the body becomes `AI_PROVIDER_NOT_PROVISIONED`. Both are logged for the operator (`source: horizon-ai`, code and provider id only) and shown as a stable code. If `HORIZON_AI_FALLBACK_PROVIDER` is set and that provider is configured, the same request is tried there once and the response header `x-horizon-provider-notice` names the original failure. No other error switches provider.
- The Hermes bearer key is `HORIZON_HERMES_API_KEY`. The model is `HORIZON_HERMES_MODEL`, or the saved admin model hint, or `hermes-4-14b` when neither is set. The base URL is `HORIZON_HERMES_BASE_URL` and must include the `/v1` prefix. These values are host environment, not committed secrets.
- Provider endpoints are server-side configured; arbitrary client-supplied URLs are not accepted.
- Local endpoints must be reachable from the HORIZON server runtime. A developer's desktop `localhost` is not reachable from the Fly production runtime.

## Security and scope

- Credential encryption: AES-256-GCM, 12-byte nonce, authenticated version/key metadata.
- Credential records remain owner-scoped and server-mediated; direct anon/authenticated table access is revoked.
- The Case Assistant retains its existing authentication, ownership, rate-limit and prompt guardrails.
- Hermes currently uses its OpenAI-compatible endpoint only. Native MCP registration/session execution belongs to phase 4.
- This routing increment affects the Case Assistant only. Other AI workflows (document extraction, interviewers, drafts and classification) retain their existing provider implementations.
- A description in this file does not prove a provider is configured or deployed. Verify the current Fly environment and run the relevant live smoke test before reporting production availability.
