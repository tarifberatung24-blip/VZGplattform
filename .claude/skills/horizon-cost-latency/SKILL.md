---
name: horizon-cost-latency
description: Budget multi-model and connector work with quotas, deadlines, caching, and graceful degradation. Use for parallel models, expensive research, OCR, browser tasks, or long-running workflows.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for parallel models, expensive research, OCR, browser tasks, or long-running workflows.

## When not to use

- Decisions about correctness, security, or approval boundaries.

Set per-task token, time, model-count, and connector-call budgets. Cache safe read-only results with freshness metadata. Cancel slow or duplicate workers and return partial results with an explicit confidence downgrade. Never trade away auth, provenance, or approval boundaries to meet a deadline.
