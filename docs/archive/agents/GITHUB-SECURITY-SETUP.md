> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# HORIZON GitHub security and agent identity — owner setup

This is an owner-operated Settings runbook. The repository PRs prepare code and CI, but do
not enable GitHub security features, create accounts/tokens, or change collaborator roles.
Do not treat this file as evidence that any setting is active.

## 1. Agent identity before ruleset activation

The owner's interactive development through their own GitHub accounts and Codespaces does
not require a separate machine account. These accounts must all follow the same branch and
pull-request controls; none except the primary owner account may have Admin or ruleset bypass.

For a fully unattended/headless agent that writes without the owner interactively operating
Codespaces, use a separately controlled GitHub App installation identity rather than sharing
the owner's personal credentials. Do not introduce that extra identity merely for the
interactive Codespaces workflow.

### Unattended/headless writers only

This section does not apply to the owner's interactive GitHub Codespaces sessions. Do not
create a separate machine account merely to continue the owner's normal Copilot/Codespaces
development.

If HORIZON later introduces a background agent that pushes code without the owner operating
Codespaces, use a repository-scoped GitHub App installation identity. Grant only the minimum
permissions needed to create branches and PRs. Do not give a background process the owner's
personal PAT, browser session, SSH key, Admin permission, or ruleset bypass.

Keep all credentials in the relevant machine or hosted-agent secret store. Never place tokens
in the repository, MCP config, prompt, log, issue, or PR body. Revoke a token immediately when
a worker or machine is retired.

### Hosted writers

For a hosted agent, prefer a GitHub App installed only on VZGplattform. Use installation
tokens, not user-to-server tokens, so the actor is the App installation rather than the owner.
Use only `contents: write`, `pull_requests: write`, and `metadata: read`.
Do not request `workflows`, `administration`, or repository/ruleset administration.
Installation tokens are short-lived; protect the App private key in the hosted agent's
secret store.

The machine identity must never be in the ruleset bypass list. No agent may possess the
owner's credentials or the GitHub App private key if that would let it administer the App.

### Owner-controlled secondary accounts and collaborators

The repository owner confirmed that `Vilstar93` and `vilstar-jpg` are their own
owner-controlled GitHub accounts, used for interactive development in GitHub Codespaces.
The live permission check reports Write for both accounts. Do not revoke or downgrade these
permissions as an automatic security cleanup; retain them for the owner's intended workflow.

The live permission check reports Read for `tarifconsult-lgtm`. Keep that account read-only
unless the owner explicitly requests a change.

These secondary accounts are not independent reviewers. Do not use one owner-controlled
account to approve another owner-controlled account's PR as a substitute for independent
review or the required owner Code Owner review. CODEOWNERS names only
`@tarifberatung24-blip`; the primary owner account remains the Code Owner.

GitHub's current Terms of Service permit one free Personal Account per person and at most
one additional free machine account used exclusively for running a machine. Do not use
multiple free Personal Accounts as rotating identities to obtain additional Copilot quotas.
The secondary accounts may be used for repository collaboration only in a way that complies
with GitHub's account and Copilot terms. A machine account, if used, must be dedicated to
automation and must not impersonate a second human reviewer.

## 2. Repository security features

In **Settings → Code security and analysis**:

1. Enable the **Dependency Graph**.
2. Enable **Secret scanning** and **Push protection** if the repository settings offer these
   switches; public-repository secret scanning capabilities may already be enabled by GitHub.
   Verify the displayed state rather than assuming it.
3. Enable **Dependabot alerts** and **Dependabot security updates**.
4. Enable **CodeQL default setup** for JavaScript/TypeScript and GitHub Actions.
5. Wait for the first successful CodeQL analysis before enabling the ruleset's Code Scanning
   merge-protection rule.

The current CI pins Dependency Review to an immutable SHA, but runs it only when the repository
Actions variable `HORIZON_DEPENDENCY_REVIEW_ENABLED` equals `true`.
After enabling Dependency Graph, add this repository variable with the exact value `true`.
A workflow run that started before the variable was saved will not retroactively reevaluate it;
push a subsequent PR commit or start a fresh run, then verify the `Review dependency changes`
job succeeds rather than being skipped. Do this before switching the ruleset to the final required check.

Do **not** enable Automatic dependency submission for this repository at this stage. HORIZON is
a Node.js/pnpm project and GitHub's supported package-ecosystem matrix lists `pnpm-lock.yaml`
for static dependency-graph analysis, but does not list pnpm/npm for automatic dependency
submission. The automatic feature runs GitHub Actions jobs on hosted runners and consumes
Actions minutes; it adds no supported build-time graph submission for the current primary
stack. Reassess only if the repository adds an ecosystem supported by automatic submission.

Secret push protection is a pre-commit barrier, not a substitute for credential isolation:
writers may have a bypass route. Investigate every bypass alert and rotate the exposed
credential. The critical rule is that production secrets must not remain repository-level
secrets available to arbitrary branch workflows.

Do not add a Dependabot version-update configuration yet. Security alerts and security
updates are enabled through Settings; grouped version-update PRs should be enabled only
after the CI required check and main ruleset are working.

## 3. Actions policy

The code PRs pin direct workflow actions to full 40-character commit SHAs.

After PR #274 has merged and every remaining workflow `uses:` line has been verified:

- In **Settings → Actions → General**, require actions to be pinned to a full-length commit
  SHA.
- Restrict allowed actions to GitHub-authored actions and explicitly selected verified
  publishers. The current external CI action that must remain allowed is `pnpm/action-setup`;
  review the actual workflow files again before restricting the list.
- Keep the repository default `GITHUB_TOKEN` permission read-only. Workflow jobs may grant
  only the minimum permissions they need.

Do not enable SHA pin enforcement while a remaining workflow uses a tag such as `@v7`,
`@v4`, `@main`, or `@latest`. That would break scheduled, backup, Steward, or migration
workflows.

## 4. Current activation order

The repository integration now has three merged layers:

1. PR #267 — scoped, read-only MCP configuration and agent-config governance.
2. PR #272 — unified CI, Dependency Review, append-only migration guard, CODEOWNERS, and the `Required PR and CI gates` aggregator.
3. PR #273 — canonical `.agents/skills/` with byte-identical Claude and Cline mirrors plus sync and conformance checks.

The original PRs #269 and #270 were superseded by #272 and #273. The original #268 was superseded by the current Draft PR #274.

The repository Dependency Graph is enabled and `HORIZON_DEPENDENCY_REVIEW_ENABLED=true` is set. Dependency Review has succeeded on the skills PR and the current production-workflow PR. Automatic dependency submission remains OFF; it is not required for this Node.js/pnpm stack.

The active `HORIZON-main-protection` ruleset has been verified, but its latest read-back still showed an empty required-status-check list, zero required approvals, and Code Owner review disabled. Finish the settings under `docs/agents/GITHUB-RULESET-SETUP.md` before treating the ruleset as a complete CI/review gate.

### Current rollout

1. Preserve the owner's existing interactive Codespaces accounts and their confirmed permissions. Do not remove or downgrade them. Secondary accounts must not have Admin or ruleset bypass.
2. In the active `HORIZON-main-protection` ruleset, add the final required check `Required PR and CI gates`, require up-to-date branches, and enable the intended review/Code Owner requirements.
3. PRs #267, #272, and #273 are merged into `main`. The current main CI run and the merged skills PR's full CI gate succeeded.
4. PR #274 is the replacement for the old #268 and remains Draft. Its rebased head passed lint, typecheck, unit/integration tests, agent governance, Agent Skills conformance, i18n, production build, Dependency Review, migration history guard, and the unified required gate.
5. Create and protect the four production Environments and three least-privilege database identities exactly as documented in `docs/agents/GITHUB-ENVIRONMENTS-SETUP.md`. Do not paste credentials into chat or repository files.
6. Only after Environment protections and credentials are validated, mark PR #274 ready and merge it. Run the read-only migration ledger audit first; review the migration plan and encrypted backup before approving any production schema apply.
7. Enable the SHA-only Actions policy only after PR #274 is merged and every remaining workflow `uses:` line has been verified as a full 40-character commit SHA. Never activate enforcement while a workflow still uses a moving tag.

## 5. Verification boundaries

- Repository CI and migration validation run on the pull-request commit; they do not prove the live production migration ledger.
- The production read-only audit has not yet been run.
- No production backup has been taken by these PRs.
- No production SQL migration has been applied by this integration.
- The migration `20261208100000_welcome_desk_checklist_due_assignee.sql` is not claimed to be present or absent in production until the read-only audit confirms it.
