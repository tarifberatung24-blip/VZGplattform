---
name: horizon-provenance
description: Add and review source-backed evidence for calculations, rules, recommendations, and extracted facts. Use when a feature displays a fact, deadline, recommendation, score, calculation, or partner option.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use when a feature displays a fact, deadline, recommendation, score, calculation, or partner option.

## When not to use

- Purely deterministic internal values that are never shown to a user.

For each material result, identify source, source date, input values, transformation/rule version, confidence, and freshness. Keep unknown values unknown.
Separate deterministic calculations from model-generated explanations. Display uncertainty and missing inputs instead of filling gaps.
Prefer immutable evidence references and append-only audit events; do not store secrets or raw customer data in logs.

## Gotchas

- **Finance figures are `verified_fact` (document-derived) vs `user_provided` (manual).** Never label
  self-reported data as verified. The Business Health Score (`lib/horizon/business-consultant/health-score.ts`,
  version `business-health-v1`) is a pure function; the LLM may only *explain* it, never produce it.
- Values that need an outside source carry `requires_external_verification` rather than a fabricated
  answer.
- The HORIZON legal stance is fixed and must stay exact: HORIZON is **not** the insurer; no guaranteed
  premium or approval; no automated decision; affiliate links are marked. Do not soften or invent these.
- `/api/health` is the honest readiness probe: it reports `send`/`sendSource`, `awin`, and `revision` from
  real configuration, and reads a failed count as `null`, never `0`.
