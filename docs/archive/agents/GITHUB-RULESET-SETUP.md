> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# HORIZON main ruleset — owner finalization

This repository already has an active branch ruleset named `HORIZON-main-protection`.
The GitHub connector can inspect ruleset state, but it cannot write repository settings.
This runbook records the verified state and the remaining owner actions.

## 1. Verified current state

The latest read-back of ruleset ID `29033635` reported:

- Enforcement: **Active**.
- Target: default branch (`main`).
- Enabled: require pull request, restrict deletions, block non-fast-forward updates, require linear history.
- Not yet configured: required status checks (empty list), required approvals (0), Code Owner review, approval of the latest push, and review-thread resolution.
- No bypass actors are currently listed.

Therefore the ruleset blocks direct updates/deletions and enforces PR-based linear history, but **it does not yet enforce CI or Code Owner approval**. Do not assume those protections are active merely because the ruleset itself says Active.

## 2. Finish the existing ruleset

Open **Settings → Rules → HORIZON-main-protection**. Do not create a second ruleset.

Keep target **Default** and enforcement **Active**.

Enable or set:

| Setting | Required value |
|---|---|
| Restrict creations | OFF |
| Restrict updates | OFF |
| Restrict deletions | ON |
| Require linear history | ON |
| Require pull request before merging | ON |
| Required approvals | 1 |
| Require Code Owner review | ON |
| Dismiss stale approvals on new commits | ON |
| Require approval of most recent reviewable push | ON |
| Require all review conversations resolved | ON |
| Require status checks to pass | ON |
| Required status check | **Required PR and CI gates** |
| Require branches to be up to date | ON |
| Block force pushes | ON |

Do not choose `check` as the final gate. That was the temporary bootstrap check. PR #272 has now introduced the unified **Required PR and CI gates** job, and its success was verified on merged PR #273 and on the current PR #274 head.

Leave these OFF for now: signed commits, successful deployment requirement, code scanning results, code quality results, coverage restriction, and automatic Copilot code review. CodeQL can be enabled separately after its first successful analysis; do not make it a required check before that.

## 3. Bypass and reviewer model

- Add only Repository role **Admin** as a bypass actor.
- Bypass mode: **For pull requests only**.
- Do not add `Vilstar93`, `vilstar-jpg`, `tarifconsult-lgtm`, GitHub Actions, or any future agent identity as bypass actors.
- Keep the primary account `tarifberatung24-blip` as the Code Owner in `.github/CODEOWNERS`.

The owner confirmed that `Vilstar93` and `vilstar-jpg` are their own interactive Codespaces accounts and should retain their existing Write access. They are collaborators, not bypass actors.

GitHub does not allow a PR author to approve their own PR. For normal owner review, create the PR from an owner-controlled secondary Write account and approve it from the primary Code Owner account. For a PR authored by the primary owner account, use the Admin pull-request-only exception only after manually reviewing the diff and confirming the full required CI gate is green. Do not use bypass to excuse a failed or missing CI result.

## 4. Already integrated and remaining

Merged into `main`:

- [PR #267](https://github.com/tarifberatung24-blip/VZGplattform/pull/267) — scoped, read-only MCP and agent configuration checks.
- [PR #272](https://github.com/tarifberatung24-blip/VZGplattform/pull/272) — CI governance, Dependency Review, append-only migration guard, CODEOWNERS, and unified required gate.
- [PR #273](https://github.com/tarifberatung24-blip/VZGplattform/pull/273) — canonical agent skills and generated mirrors.

Superseded and closed:

- #269 → replaced by #272.
- #270 → replaced by #273.
- #268 → replaced by current Draft [PR #274](https://github.com/tarifberatung24-blip/VZGplattform/pull/274).

PR #274 contains the production migration/backup workflows. It remains Draft until the four Environments, secrets, and least-privilege database roles are configured. No production audit, backup, or migration has been run by this integration.

## 5. Final functional test

After saving the ruleset:

1. Reopen it and confirm the read-back contains the required check `Required PR and CI gates`, one approval, and Code Owner review.
2. Create a test PR from `Vilstar93` or `vilstar-jpg`; confirm the required status check blocks merging until it succeeds.
3. Approve that PR from `tarifberatung24-blip` as Code Owner.
4. Confirm direct pushes to `main` and force pushes are rejected.
5. Confirm the secondary accounts cannot bypass.

Do not change repository visibility to Private while relying on GitHub Free environment required-reviewer protections; re-check current plan/visibility limitations before any visibility change.
