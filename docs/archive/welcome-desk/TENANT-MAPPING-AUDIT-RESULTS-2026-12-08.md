> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# Production tenant reconciliation — 2026-12-08

**Project:** HORIZON Production — Supabase Frankfurt  
**Read-only execution:** 2026-12-08  
**SQL source:** `docs/welcome-desk/tenant-mapping-audit.sql`  
**Scope:** canonical Welcome Desk cases, linked checklist items, site messages and hiring candidates.

## Verified database state

The Production migration ledger contains **79 repository migrations**, through `20261207154000_welcome_desk_candidate_documents_guard_fix`. The Production sync workflow #47934121520 applied pending migrations, verified the ledger, uploaded an encrypted backup and completed the Render health check with HTTP 200.

The tenant catalog itself is empty:

| Entity | Production rows |
|---|---:|
| `organizations` | **0** |
| `organization_members` | **0** |

## Reconciliation result

| Record type | Records requiring review | Reason |
|---|---:|---|
| Welcome Desk cases | **3** | `cases.organization_id IS NULL` |
| Checklist items | **18** | The linked case has no organization |
| Site messages | **2** | The linked case has no organization |
| Hiring candidates | **1** | `welcome_desk_hiring_candidates.organization_id IS NULL` |
| **Total** | **24** | No canonical organization or membership evidence exists |

The unassigned candidate is linked to one of the three unassigned Welcome Desk cases. The case owners have no organization membership evidence; in fact, the Production organization and membership tables both contain zero rows.

## Decision

**No tenant mapping is currently supportable.** There is no existing organization to use as a target and no membership evidence to establish one. A guessed organization ID or an automatic assignment would create an invalid tenant boundary.

All 24 records remain in their current owner/case scope. No customer row was inserted, updated or deleted. No schema, RLS policy, Storage object, secret or deployment was changed by this audit.

The row-level SQL query returns only record UUIDs, owner UUIDs, linked-case UUIDs and membership evidence. It does not return names, contact details, message text, documents or OCR content. Do not commit its live row output to Git.

## Required next gate

1. Establish the actual legal/business organization(s) through the normal owner-approved organization onboarding process.
2. Add only the verified users to `organization_members` with the correct roles.
3. Re-run the read-only audit. Use linked case evidence to propose parent-case scope; child checklist and messages inherit scope through that case.
4. Review the candidate separately and require its `organization_id` to match its linked Welcome Desk onboarding case.
5. Apply mappings only in a separate, owner-approved, backed-up data operation after every affected record has a documented decision.

Until those prerequisites exist, the correct status is **`BLOCKED — NO TARGET ORGANIZATION`**, not a mapping failure and not permission to auto-create tenants.
