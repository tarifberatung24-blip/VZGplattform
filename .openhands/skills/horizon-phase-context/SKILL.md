---
name: horizon-phase-context
description: Optional HORIZON phase notes from the map and the ledger. Use only when the owner names a phase. A missing phase declaration does not block the work.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.1.0"
---

The context loader is optional. It does not sequence work and it does not block an owner-authorized change.

## When not to use

- Any task the owner authorized without naming a phase.
- Editing product code, schema, or copy because a phase number exists in the ledger.

When the owner names a phase, `node scripts/horizon-context.mjs <PHASE>` prints that phase's map and ledger excerpt. The excerpt is context, not a gate. A module accepted as DONE/FROZEN stays protected unless the owner reopens it. Do not edit the Master Map or the Build Ledger to make work look complete.
