# WD-03 tenant mapping decision

**Production status:** `PRODUCTION_UNVERIFIED`

This template is used only after an explicitly approved read-only production audit.
It records human decisions. It does not authorize or execute data mapping.

## Evidence

- Audit owner:
- Audit date:
- Supabase project/ref:
- Migration history reviewed:
- Repository migration:
- Repository schema ledger:
- Audit SQL file: `docs/welcome-desk/tenant-mapping-audit.sql`
- Export location:  
- PII excluded: yes / no

## Read-only results

| Result | Count / identifiers | Human interpretation |
| --- | ---: | --- |
| Candidates without organization |  |  |
| Candidate/case organization conflicts |  |  |
| Candidate owner membership gaps |  |  |
| Non-Welcome-Desk linked cases |  |  |

Do not use owner, email, membership, site name or employer text as the sole mapping
rule. Exact organization identifiers and explicit evidence are required.

## Decision per candidate or batch

| Candidate ID | Evidence reviewed | Target organization | Decision | Approved by | Applied? |
| --- | --- | --- | --- | --- | --- |
|  |  |  | unresolved / approved / rejected |  | no |

`Approved` in this table does not mean applied. Production mapping requires a
separate owner-approved migration or controlled data operation and is not part of
this repository implementation.

## Final status

- [ ] `PRODUCTION_UNVERIFIED` (default)
- [ ] Read-only audit approved and evidence attached
- [ ] Human decisions approved
- [ ] Production mapping explicitly approved
- [ ] Mapping applied and re-audited
