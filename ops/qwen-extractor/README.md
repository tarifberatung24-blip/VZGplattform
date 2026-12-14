# Horizon Qwen extraction service

Isolated CPU inference service for the Agent Runs `extract_proposed_facts` operation.
It has no Supabase credentials and cannot read cases or documents itself. Horizon
sends only owner-scoped page text and persists output through the existing
owner-scoped Case Repository.

## Model

Place the Qwen2.5-1.5B-Instruct Q4_K_M GGUF at
`ops/qwen-extractor/models/Qwen2.5-1.5B-Instruct-Q4_K_M.gguf`.
The model file is intentionally not committed to Git. The official Qwen GGUF repository documents the Q4_K_M variant.\n\nDownload it on the VPS (Python 3 and pip required):\n\n```bash\ncd ops/qwen-extractor\nmkdir -p models\npython3 -m pip install --user -U huggingface_hub\nhf download Qwen/Qwen2.5-1.5B-Instruct-GGUF --include "*Q4_K_M.gguf" --local-dir ./models\nfind ./models -type f -iname "*Q4_K_M.gguf" -exec cp {} ./models/Qwen2.5-1.5B-Instruct-Q4_K_M.gguf \\;\n```

## Start

1. Point `QWEN_DOMAIN` to this VPS in DNS.
2. Set `HORIZON_ALLOWED_IPS` to the Horizon application's fixed outbound IP/CIDR.
   Do not use `0.0.0.0/0`; if the app has no stable egress IP, stop and establish
   a private authenticated tunnel before deployment.
3. Generate the shared API secret and start the service:

```bash
cd ops/qwen-extractor
cp .env.example .env
openssl rand -hex 32
# Paste the generated value into .env as QWEN_API_KEY.
docker compose up -d
docker compose logs -f qwen-extractor
```

Caddy terminates HTTPS automatically and rejects source IPs outside the allow-list.
llama.cpp additionally requires the bearer API key. The inference container itself
is not published on a host port.

Configure Horizon with:
- `HORIZON_QWEN_EXTRACTOR_URL=https://YOUR-QWEN-DOMAIN/v1/chat/completions`
- `HORIZON_QWEN_EXTRACTOR_API_KEY` = the same secret as `QWEN_API_KEY`

## Resource envelope

The inference container is capped at 2.8 GB RAM, 2 CPU cores, 4,096 context tokens
and one parallel slot. On a 4 GB VPS keep the host otherwise idle and enable swap.
This is a constrained CPU service, not a high-throughput inference server.

## Security and data handling

- llama.cpp API key is mandatory; the inference container is read-only except tmpfs.
- Caddy enforces HTTPS and an IP allow-list; port 8080 is internal to Docker.
- The model directory is mounted read-only.
- No Supabase credentials, production secrets or customer data belong on this host.
- The service receives text only after owner-scoped repository reads.
- Every extracted fact must quote exact evidence from its document and page.
- Zod validates all fields; unsupported evidence is discarded.
- Facts are stored unconfirmed. The model cannot confirm, approve, send or sign.
