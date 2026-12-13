# SOP-OPS-001 — Deadline monitor

**Version:** 1.0.0
**Owner:** HORIZON Alpha Team
**Autonomy:** fully-autonomous for internal reminders only
**Allowed operations:** `read_case`, `propose_next_step`

## Procedure

1. Read dates from confirmed case fields or quoted document evidence.
2. Preserve the source and confidence for every date.
3. Create or update an internal reminder only through the existing task/notification workflow.
4. Escalate ambiguous or conflicting dates to human review.

## Letter deadline guard (B2C)

The deadline of an explained letter is watched without AI by the daily
notifications run (`lib/notifications/rules.ts`, `letterDeadlineDrafts`):
one reminder in the last week, one in the last 2 days, one on the day and one
the day after a missed deadline, until the user marks the letter as done.
The date is the user's correction or the explainer's date with quoted
evidence; nothing else counts. Reminders carry the date and the sender type
only, never the sender's name, the subject or letter text.

## Refusal conditions

- date is inferred rather than evidenced;
- reminder would transmit information externally;
- deadline conflicts cannot be resolved from the case.

## Output

Evidence-linked internal reminder proposal. No external message or submission.
