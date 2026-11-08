# HORIZON AI CONNECT

Status: first server-side integration slice. It is not a claim that all providers are configured or that user-managed credentials/MCP execution are shipped.

## Purpose

A single, admin-only control plane for discovering configured AI providers and checking their connectivity. It extends the existing HORIZON AI routing architecture rather than creating a second assistant pipeline.

## Included providers

| Provider | Protocol | Configuration |
| --- | --- | --- |
| Ollama | Native `/api/tags` | `HORIZON_OLLAMA_BASE_URL`, optional `HORIZON_OLLAMA_API_KEY`, optional `HORIZON_OLLAMA_MODEL` |
| OpenAI | OpenAI-compatible `/models` | `OPENAI_API_KEY`, optional `HORIZON_OPENAI_BASE_URL`, `OPENAI_MODEL` |
| Anthropic Claude | Anthropic `/models` | `ANTHROPIC_API_KEY`, optional `HORIZON_ANTHROPIC_BASE_URL`, `ANTHROPIC_MODEL` |
| OpenRouter | OpenAI-compatible `/models` | `OPENROUTER_API_KEY`, optional `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL` |
| Hermes Agent | OpenAI-compatible `/models` | `HORIZON_HERMES_BASE_URL`, optional `HORIZON_HERMES_API_KEY`, `HORIZON_HERMES_MODEL` |
| LM Studio | OpenAI-compatible `/models` | `HORIZON_LM_STUDIO_BASE_URL`, optional `HORIZON_LM_STUDIO_API_KEY`, `HORIZON_LM_STUDIO_MODEL` |
| vLLM | OpenAI-compatible `/models` | `HORIZON_VLLM_BASE_URL`, optional `HORIZON_VLLM_API_KEY`, `HORIZON_VLLM_MODEL` |

Provider endpoints and credentials are read only from server environment variables. No endpoint or secret is accepted from a browser request. Credentials are never returned by the API. Local endpoints must be reachable from the HORIZON server runtime; a developer's desktop localhost is not reachable from Render.

## API

- `GET /api/horizon/ai-connect` — admin-only provider status and capability flags.
- `POST /api/horizon/ai-connect` — admin-only connection test and model discovery. Body: `{"action":"test","provider":"ollama"}`.

Access is restricted to authenticated users whose email is listed in `EDITOR_ADMIN_EMAILS`. Responses are non-cacheable. Provider requests have an 8-second timeout and do not follow redirects.

## Explicit boundaries

- The first slice does not persist user-entered credentials or expose a browser form for them.
- It does not modify Supabase schema, RLS, or production environment variables.
- It does not yet route customer conversations through every provider; existing Case Assistant routing remains unchanged.
- MCP server registration/session execution and Hermes-specific native APIs are not implemented in this slice. Hermes is supported only when it exposes an OpenAI-compatible model endpoint.
- A configured provider is not necessarily reachable or ready; connection test evidence is required.
- Customer data stays under the existing local-first/cloud-fallback policy. No automatic cloud fallback is enabled by this module.

## Next implementation increment

Add an encrypted, owner-scoped credential vault and a provider management UI after approving the additive Supabase migration, RLS policy, key rotation/deletion behavior, and endpoint allowlist. Then connect the selected provider adapters to the existing AI SDK routing layer with explicit per-task data policies and audit provenance.
