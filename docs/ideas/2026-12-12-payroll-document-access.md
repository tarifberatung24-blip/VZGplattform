# Employee Access to Payroll Documents

- Date: 2026-12-12
- Author model: Manus (research-derived seed)
- Area: welcome-desk
- Problem it solves (1–3 sentences): The current payroll handoff supports an employer-controlled handoff workflow, but that is different from giving each worker a secure place to retrieve payroll documents later. Workers may otherwise need to ask managers repeatedly for copies of payslips or payroll statements.
- Idea: Explore a worker-scoped document area where an authorized employer can share a payslip or payroll statement for a specific period and the worker can securely view or download it. Include upload/availability notifications and an access audit; do not add payroll calculation, payment processing, or an assumed external payroll integration.
- Effort: M/L
- Risk / GDPR notes: Payslips contain highly sensitive financial and personal data. Require strict employee identity, organization/case scoping, private storage, short-lived access links, access auditing, defined retention/deletion, and review of German payroll-record obligations. Do not expose documents to AI models by default. Assess any new dependency or migration before approval.
- Status: new

Research context: Manus's Rippling HRIS research covers employee self-service, document management, and permission profiles in `docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md`. The current payroll handoff in PR #264 is not equivalent to employee self-service document access; this idea remains unapproved.
