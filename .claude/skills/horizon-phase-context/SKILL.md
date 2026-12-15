---
name: horizon-phase-context
description: Optional HORIZON phase notes from the map and the ledger. Use only when the owner names a phase. A missing phase declaration does not block the work.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.1.0"
---

The context loader is optional. It does not sequence work and it does not block an owner-authorized change.
Its Constitution, Master Map, and Build Ledger inputs are legacy phase snapshots kept for compatibility;
their old approval, DONE/FROZEN, deployment, and status text is not current operational authority.
Current rules come from the implementation, AGENTS.md, docs/REPO_MAP.md,
.github/copilot-instructions.md, and CLAUDE.md.

## When not to use

- Any task the owner authorized without naming a phase.
- Editing product code, schema, or copy because a phase number exists in the ledger.

When the owner names a phase, `node scripts/horizon-context.mjs <PHASE>` prints that phase's map and ledger excerpt. The excerpt is context, not a gate. Historical DONE/FROZEN labels do not block owner-authorized work. Verify current behavior in code and tests; do not infer a current approval state from the legacy ledger. Do not edit the Master Map or Build Ledger to make work look complete.
