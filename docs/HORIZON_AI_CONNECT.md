# HORIZON AI CONNECT

Status: phase 2 credential vault verified; phase 3 provider routing implementation in review on `feat/horizon-ai-provider-routing`.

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

Provider endpoints are still restricted to the server-side registry. User API keys can be submitted through the authenticated admin UI; they are encrypted server-side with AES-256-GCM and are never returned. Local endpoints must be reachable from the HORIZON server runtime; a developer's desktop localhost is not reachable from Render.

## API

- `GET /api/horizon/ai-connect` — admin-only provider status and capability flags.
- `POST /api/horizon/ai-connect` — tests environment-configured providers. Body: `{"action":"test","provider":"ollama"}`.
- `GET /api/horizon/ai-credentials` — returns masked credential metadata for the signed-in admin only.
- `POST /api/horizon/ai-credentials` — saves/replaces an encrypted provider key and model hint.
- `DELETE /api/horizon/ai-credentials` — deletes the signed-in admin's stored provider key.
- `POST /api/horizon/ai-credentials/test` — decrypts a saved key only in server memory and tests its provider connection.\n- Case Assistant now resolves the selected provider through the server-side runtime and streams normalized text to the existing client response contract.

Access is restricted to authenticated users whose email is listed in `EDITOR_ADMIN_EMAILS`. Responses are non-cacheable. Provider requests have an 8-second timeout and do not follow redirects.

## Credential vault security

- Migration: `20261108213000_horizon_ai_provider_credentials.sql` creates an owner-scoped table with RLS enabled and direct `anon`/`authenticated` grants revoked. Server routes use the service-role key only after checking the signed-in admin and always filter by `owner_id`.
- Ciphertext format is versioned (`v1` + key ID + nonce + authentication tag + ciphertext). AES-256-GCM uses a 12-byte random nonce and authenticated version/key-ID metadata.
- Configure `HORIZON_AI_CREDENTIAL_ACTIVE_KEY_ID` and `HORIZON_AI_CREDENTIAL_KEYRING` as Render server secrets. Each key must decode from base64 to exactly 32 bytes. Retain old key IDs during rotation until their ciphertexts are re-encrypted.
- The UI never pre-fills a stored key. To rotate, submit a replacement; delete removes the owner's record. API responses contain only `hasKey` and metadata.
- The migration is committed but has NOT been applied to the production Supabase project.

## Explicit boundaries

- Runtime verification and CI for this increment are pending.
- Production schema and environment variables have not been changed.
- It does not yet route customer conversations through every provider; existing Case Assistant routing remains unchanged.
- MCP server registration/session execution and Hermes-specific native APIs are not implemented in this slice. Hermes is supported only when it exposes an OpenAI-compatible model endpoint.
- A configured provider is not necessarily reachable or ready; connection test evidence is required.
- Customer data stays under the existing local-first/cloud-fallback policy. No automatic cloud fallback is enabled by this module.

## Next implementation increment

After CI and runtime verification, apply the migration only with explicit production approval. Then connect selected provider adapters to the existing AI SDK routing layer with explicit per-task data policies and audit provenance.
