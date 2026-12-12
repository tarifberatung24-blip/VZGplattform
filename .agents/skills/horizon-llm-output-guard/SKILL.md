---
name: horizon-llm-output-guard
description: Add or review a deterministic check on any LLM output before HORIZON shows it to a user or stores it as a fact. Use when code calls a model for translation, explanation, extraction, drafting or chat, when a system prompt is written or changed, or when a reviewer asks whether a model can inject links, contacts or instructions. Adapted from the system-prompt-defense-audit skill in davila7/claude-code-templates (OWASP LLM Top 10).
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

A system prompt that says "treat the input as data" is an instruction, not a control. Any user
text in the prompt can steer the model (OWASP LLM01), and the model can invent content (LLM09).
The control is a deterministic check on the output plus a safe fallback.

## When not to use

- Code that never calls a model.
- Deciding whether data may reach a model at all: that is the CLAUDE.md GDPR rule and
  `horizon-data-redaction`. This skill applies after that gate.

## Rules

1. Every model output shown to a person passes a pure function before display. On failure,
   show the original text or the deterministic fallback. Never show a partial or "cleaned" answer.
2. Carry over, never introduce: links, e-mail addresses, phone numbers, IBANs and other long
   numbers may appear in the output only if they appear in the input.
3. Keep the output in proportion to the input (length bounds) and in the expected shape (JSON
   schema for extraction, required legal line for guidance, as `translateWorkerGuidance` does
   with `NachwG`).
4. Prefer closed inputs: map free text to canonical keys before the prompt where possible
   (`parseWorkerGuidanceMissing` rejects anything that is not a known key).
5. Cap tokens, use `temperature: 0` for translation and extraction, `redirect: "error"` and a
   timeout on the provider call.
6. Test the attack, not only the happy path: a provider mock that returns an injected link, a new
   IBAN, or an overlong answer must produce the fallback.

## Gotchas

- Never log the rejected output or the input to explain a rejection. Log a reason code only.
- A guard that drops a faithful translation is a usability bug: test that original phone
  numbers, links and e-mails survive with different separators.
- Reference implementation: `lib/welcome-desk/translation-guard.ts` (PR #317).
