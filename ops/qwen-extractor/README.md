# Horizon Qwen extraction service

Isolated CPU inference service for the Agent Runs `extract_proposed_facts` operation.
It has no Supabase credentials and cannot read cases or documents itself. Horizon
sends only owner-scoped page text and persists output through the existing
owner-scoped Case Repository.

## Model

Place the Qwen2.5-1.5B-Instruct Q4_K_M GGUF at
`ops/qwen-extractor/models/Qwen2.5-1.5B-Instruct-Q4_K_M.gguf`.
The model file is intentionally not committed to Git.

## Start

```bash
cd ops/qwen-extractor
cp .env.example .env
openssl rand -hex 32
# Paste the generated value into .env as QWEN_API_KEY.
docker compose up -d
docker compose logs -f qwen-extractor
```

The service binds to loopback only (`127.0.0.1:8080`). Do not publish port 8080
directly to the public internet. For a remote Horizon application, put it behind
a TLS reverse proxy with an IP allow-list and keep the llama.cpp bearer key secret.
Configure the Horizon application with `HORIZON_QWEN_EXTRACTOR_URL` pointing to
`https://YOUR-PRIVATE-HOST/v1/chat/completions` and
`HORIZON_QWEN_EXTRACTOR_API_KEY` set to the same secret. Allow only the Horizon
application's known egress IP. If it has no stable egress IP, use a private
authenticated tunnel; do not open inference port 8080 globally.

## Resource envelope

The service is capped at 3.5 GB RAM, 2 CPU cores, 4,096 context tokens and one
parallel slot. On a 4 GB VPS keep the host otherwise idle and enable swap. This is
a constrained CPU service, not a high-throughput inference server.

## Security and data handling

- llama.cpp API key is mandatory; the container is read-only except tmpfs.
- The model directory is mounted read-only.
- No Supabase credentials, production secrets or customer data belong on this host.
- The service receives text only after owner-scoped repository reads.
- Every extracted fact must quote exact evidence from its document and page.
- Zod validates all fields; unsupported evidence is discarded.
- Facts are stored unconfirmed. The model cannot confirm, approve, send or sign.
