# AI-Assisted Onboarding Reminders

- Date: 2026-12-12
- Author model: Manus (research-derived seed)
- Area: welcome-desk
- Problem it solves (1–3 sentences): Static due-date notices do not explain the most useful next action for a particular onboarding case, and managers can spend time rewriting repetitive follow-ups. The existing notifications inbox is operational plumbing, not an AI-assisted reminder authoring workflow.
- Idea: Explore AI-generated, context-aware reminder drafts based only on checklist metadata, due dates, language, and assigned responsibility. Require a manager to review and approve each reminder before delivery; never let the model change a checklist status or make an employment decision.
- Effort: L
- Risk / GDPR notes: Keep prompts to the minimum necessary metadata and exclude uploaded document contents and sensitive personal details. Enforce organization and case authorization before generation and delivery; disclose any model subprocessor and processing location, define retention/logging, and prevent cross-tenant context leakage. A human approval step is mandatory.
- Status: new

Research context: Manus's Rippling workflow research describes event- and schedule-triggered workflows and notifications in `docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md`. This idea adds a human-approved AI drafting layer and is not an approved task.
