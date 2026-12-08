# HORIZON main ruleset — owner activation guide

This is an owner-operated GitHub Settings task. The repository connector can prepare code and
CI, but it cannot create or edit repository rulesets, environments, secret scanning settings,
or collaborator permissions. Do not treat this guide as evidence that any setting is active.

## Bootstrap prerequisites

Before enabling the ruleset:

1. Keep the owner-controlled personal accounts and their existing Write permissions; interactive
   Codespaces development does not need a separate machine account.
2. Ensure every account used for development creates branches and PRs only. Only the primary
   owner account may have Admin or ruleset bypass.
3. If a truly unattended/headless writer is added later, isolate it behind a repository-scoped
   GitHub App identity; never share the owner's personal credentials with background agents.
4. Enable the repository Dependency Graph and set the Actions variable
   `HORIZON_DEPENDENCY_REVIEW_ENABLED=true`. On PR #269, verify that the
   `Review dependency changes` job runs and succeeds rather than being skipped.
5. The current `main` branch already has a successful GitHub Actions job named `check`
   (verified on the current main commit). Use this as a temporary bootstrap status check.
   The final aggregator `Required PR and CI gates` is introduced by PR #269 and cannot be
   required on main until that PR has merged.

## Bootstrap ruleset — activate before merging the governance PRs

Create a branch ruleset targeting `~DEFAULT_BRANCH` (currently `main`) with enforcement
set to **Active**.

Enable:

- Restrict branch deletion.
- Block force pushes / non-fast-forward updates.
- Require linear history.
- Require a pull request before merging.
- Require 1 approval.
- Require review from Code Owners.
- Dismiss stale approvals when new commits are pushed.
- Require approval of the most recent reviewable push.
- Require all review conversations to be resolved.
- Require the existing GitHub Actions status check named `check` as the temporary
  bootstrap gate. Select the check from the GitHub Actions integration.
- Keep strict up-to-date branch checks enabled.
- Keep the repository default `GITHUB_TOKEN` permission read-only; grant write permissions
  only at the specific job that needs them.

The `check` gate is temporary. It protects the initial merge sequence while the new unified
gate is still inside PR #269.

### Bypass

- Only Repository role **Admin**.
- Bypass mode: **For pull requests only**.
- Never add an owner-controlled secondary account, a machine identity, or GitHub Actions as bypass actors.
- Never use **Always allow** or **Exempt**.

All current bootstrap PRs were opened by the repository owner account. GitHub does not allow
a PR author to approve their own PR. The owner may therefore use the Admin pull-request-only
bypass for these owner-authored PRs after manually reviewing their diffs and confirming CI.
This bypass must never be granted to an agent. Future agent-authored PRs must receive the
owner's Code Owner approval in the normal way.

## Final required check after PR #269

After PR #269 is merged:

1. Confirm `Required PR and CI gates` succeeds on the main branch and on a normal PR.
2. Edit the same ruleset and replace the temporary `check` requirement with the single
   required status check **Required PR and CI gates**, supplied by GitHub Actions.
3. Do not require the individual path-dependent migration job as a separate status check.
4. Verify a migration-changing PR runs the append-only guard and PostgreSQL dry-run before
   relying on this rule as the only required check.

## Repository merge settings

Under Settings → General → Pull Requests:

- Allow squash merging only.
- Disable merge commits and rebase merging.

The linear-history rule must remain enabled in the ruleset.

## CodeQL and Actions policy

- Do not add CodeQL as a required status check yet. Enable CodeQL default setup for
  JavaScript/TypeScript and GitHub Actions, wait for the first successful analysis, then add
  the Code Scanning merge-protection rule for the CodeQL tool, with high-or-higher severity
  and errors threshold.
- Keep SHA-only Actions enforcement disabled until PR #268 has merged and every remaining
  workflow `uses:` line has been reviewed and pinned to a full 40-character commit SHA.
- Restrict allowed actions only after verifying every workflow. The known external publisher
  required by CI is `pnpm/action-setup`; recheck all workflow files before restricting the list.

## Important deadlocks

- PR authors cannot approve their own pull requests.
- The owner cannot approve an owner-authored PR; use the Admin pull-request-only bypass for
  those owner PRs.
- An agent PR must be approved by the owner as Code Owner.
- With `require_last_push_approval`, an owner push to an agent branch can make the owner
  ineligible to approve. Do not push fixup commits to agent-owned branches; return corrections
  as review comments.
- CODEOWNERS must cover `.github/CODEOWNERS`, all instruction files, MCP configs, migration
  files, access-control code, and agent skill directories.

## After activation — merge sequence

1. Activate the bootstrap ruleset using the existing `check` status check.
2. Manually review and merge PR #267 with Admin pull-request-only bypass; verify both Supabase
   MCP configurations remain project-scoped and read-only.
3. After #267 merges, retarget PR #269 and PR #270 to `main`, refresh their branches as needed,
   and rerun their checks.
4. Merge PR #269 with the same owner-only PR bypass after its CI, dependency review, migration
   guard, and required aggregator pass.
5. Replace the ruleset's temporary `check` status requirement with
   `Required PR and CI gates`.
6. Merge PR #270 only after its refreshed CI passes. Future agent-authored PRs use normal
   owner Code Owner approval, not bypass.
7. Configure and validate all four production Environments and least-privilege database
   credentials before merging PR #268.
8. After #268 merges, run the read-only migration ledger audit. Review the complete pending
   migration list and encrypted backup before approving any production schema apply.
9. Test one PR from an owner-controlled secondary account and one PR authored by the primary
   owner. Verify direct pushes to main are rejected, secondary accounts cannot bypass, and the
   primary owner can approve secondary-account PRs as Code Owner. Owner-authored PRs use the
   documented Admin pull-request-only exception after CI and manual review.
