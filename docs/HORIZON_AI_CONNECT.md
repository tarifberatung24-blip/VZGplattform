# HORIZON AI CONNECT

Status: phase 2 credential vault verified; phase 3 provider routing implementation submitted in PR #193.

## Purpose

A single, admin-only control plane for discovering configured AI providers and checking connectivity. The Case Assistant now uses a server-side provider runtime rather than hard-coding Groq.

## Registered providers

| Provider | Runtime protocol | Configuration |
| --- | --- | --- |
| Ollama | Native chat NDJSON | `HORIZON_OLLAMA_BASE_URL`, optional `HORIZON_OLLAMA_API_KEY`, `HORIZON_OLLAMA_MODEL` |
| OpenAI | OpenAI-compatible SSE | `OPENAI_API_KEY`, optional `HORIZON_OPENAI_BASE_URL`, `OPENAI_MODEL` |
| Anthropic Claude | Messages SSE | `ANTHROPIC_API_KEY`, optional `HORIZON_ANTHROPIC_BASE_URL`, `ANTHROPIC_MODEL` |
| OpenRouter | OpenAI-compatible SSE | `OPENROUTER_API_KEY`, optional `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL` |
| Hermes Agent | OpenAI-compatible SSE | `HORIZON_HERMES_BASE_URL`, optional `HORIZON_HERMES_API_KEY`, `HORIZON_HERMES_MODEL` |
| LM Studio | OpenAI-compatible SSE | `HORIZON_LM_STUDIO_BASE_URL`, optional `HORIZON_LM_STUDIO_API_KEY`, `HORIZON_LM_STUDIO_MODEL` |
| vLLM | OpenAI-compatible SSE | `HORIZON_VLLM_BASE_URL`, optional `HORIZON_VLLM_API_KEY`, `HORIZON_VLLM_MODEL` |
| Groq (legacy default) | OpenAI-compatible SSE | `GROQ_API_KEY`, optional `HORIZON_GROQ_BASE_URL` |

## Provider selection

Set `HORIZON_AI_ROUTING_PROVIDER` to exactly one of `groq`, `ollama`, `openai`, `anthropic`, `openrouter`, `hermes`, `lm-studio`, or `vllm`. If omitted, the runtime keeps `groq` as the backwards-compatible default.

The runtime first resolves an enabled encrypted credential saved by the authorized admin in `horizon_ai_provider_credentials`, then falls back to the provider's server environment credential. The key is decrypted only in server memory and is never returned to the browser.

## Runtime behavior

- Case Assistant provider selection occurs only after authentication, input validation, rate limiting and case ownership checks.
- OpenAI-compatible streams, Anthropic Messages streams and Ollama NDJSON are normalized to the existing plain-text assistant stream.
- Response headers include provider, model and prompt version for provenance.
- There is no automatic cross-provider fallback. A failed selected provider returns an error instead of silently sending case data to another provider.
- Provider endpoints are server-side configured; arbitrary client-supplied URLs are not accepted.
- Local endpoints must be reachable from the HORIZON server runtime. A developer's desktop `localhost` is not reachable from Render.

## Security and scope

- Credential encryption: AES-256-GCM, 12-byte nonce, authenticated version/key metadata.
- Credential records remain owner-scoped and server-mediated; direct anon/authenticated table access is revoked.
- The Case Assistant retains its existing authentication, ownership, rate-limit and prompt guardrails.
- Hermes currently uses its OpenAI-compatible endpoint only. Native MCP registration/session execution belongs to phase 4.
- This routing increment affects the Case Assistant only. Other AI workflows (document extraction, interviewers, drafts and classification) retain their existing provider implementations.
- No production deployment or environment changes are included in PR #193. CI, code review, merge authorization and a live provider smoke test remain separate completion gates.
