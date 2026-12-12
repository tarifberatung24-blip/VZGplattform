---
name: horizon-data-subject-rights
description: Build or review DSGVO data-subject rights for HORIZON users and Welcome Desk workers - access and export (Art. 15/20), erasure (Art. 17), consent withdrawal and retention. Use when a task adds export, delete-account, retention, consent or processing-record features, or answers an employer's DSGVO question in product. Adapted from the data-privacy-compliance skill in davila7/claude-code-templates.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use when code must let a person see, take or remove their own data, or when a feature changes
what personal data HORIZON keeps and for how long.

## When not to use

- Legal advice to a user. HORIZON states what it processes; it does not decide a user's rights.
  Never make a compliance claim the code does not implement.
- Internal admin views with no personal data.

## Roles first

For Welcome Desk the employer (staffing firm) is usually the controller and HORIZON the
processor. A worker's request may need to go to the employer. Write down which role applies
before building the flow, and do not invent a legal conclusion in copy.

## Rules

1. Identity from the session only. Export and erasure act on `auth.uid()` data; an employer acts
   only inside its organization through existing RLS. Never take an owner id from the request body.
2. Export (Art. 15/20): machine-readable JSON plus the user's stored files, built server-side,
   delivered through private storage with a short-lived signed URL. No export by e-mail attachment.
3. Erasure (Art. 17): delete or anonymize in one server-side path. Keep only what a law requires
   (record why, and until when). Withdrawing Art. 9 consent (`WELCOME_DESK_ART9_FACT`) stops
   processing of that data even when the account stays.
4. Consent is evidence: keep version (`ART9_CONSENT_VERSION`), time and actor. Never rewrite a
   consent row; append.
5. Every export, erasure and consent change leaves an audit event without content.
6. Data sent to an external LLM is covered by the CLAUDE.md rule: no worker data unless the
   documented exception applies. A rights feature must not add a new model call.

## Gotchas

- Schema work means a new migration with a rollback; never edit existing files in
  `supabase/migrations`, never apply SQL yourself (`docs/agent-playbook/migrations.md`).
- Storage objects are not removed by a row delete. Erasure must list and delete the objects too.
- Test the denied case: a member of another organization requesting export or erasure gets
  nothing.
