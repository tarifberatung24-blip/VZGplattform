# Future Ideas

## Purpose

This directory is a parking lot for **future ideas** that coding or analysis models notice while working on the repository.

It is **not a task list**. Nothing recorded here is approved, prioritized, committed, or authorized for implementation. An idea is a suggestion for the owner to review, not an instruction to build it.

## One idea per file

Every idea must be stored in its own file using this exact naming pattern:

`docs/ideas/YYYY-MM-DD-short-slug.md`

Create one file per idea, never a shared rolling list. This keeps parallel agents from editing the same file and conflicting with one another.

Use `_TEMPLATE.md` as the starting point. Keep the slug short, descriptive, lowercase, and hyphen-separated.

## Rules

- Do not include secrets, credentials, tokens, private keys, or other sensitive configuration.
- Do not include customer data, personal data, real case details, uploaded document contents, or identifying examples. Use generic descriptions only.
- This branch is documentation-only. Do not change application code, tests, configuration, workflows, dependencies, schemas, or migrations.
- Only files matching `docs/ideas/*.md` may be added or changed on this branch.
- Do not merge `brainstorming-ideas` into `main`, and do not open a pull request from this branch. The branch is a permanent idea inbox, not a delivery branch.
- The owner reviews ideas and, when appropriate, promotes selected items into the actual build plan. Promotion is a separate owner decision; an idea's presence or status never authorizes implementation.
- Keep each entry concise, specific, and honest about effort, risk, assumptions, and GDPR implications.
- Use only the status vocabulary in the template: `new`, `reviewed`, `planned`, or `rejected`. A status of `planned` still does not authorize implementation by itself.

## Template

Copy `docs/ideas/_TEMPLATE.md` into a new dated file and replace every placeholder. Keep one idea per file.
