---
name: horizon-fly-ops
description: Diagnose Fly.io builds, deploys, machines, logs, networking, and runtime health without changing production configuration implicitly. Use for Fly production deployment or runtime incidents.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for Fly.io production deployment or runtime incidents.

## When not to use

- Application-code changes; this skill only diagnoses deployment and runtime health.
- Supabase schema or migration operations.
- Production changes to secrets, machine size, scaling, DNS, certificates, or service configuration without explicit owner authorization.

## Investigation sequence

1. Confirm the repository, branch, exact commit, and whether the manual `.github/workflows/fly-deploy.yml` workflow ran for that commit.
2. Confirm the app is `vzgplattform`, primary region is `fra`, and the production origin is `https://horizon-platform.de`.
3. Separate GitHub runner/build failures from Fly release, machine startup, health-check, networking, and application-route failures.
4. Read workflow logs and Fly application logs with credentials and customer data redacted. Never paste secrets, tokens, private config, or raw user data into chat or a report.
5. Probe `https://horizon-platform.de/api/health` and compare the reported deployed revision with the intended commit. Then probe the relevant localized route.
6. State exactly what was observed and what remains unverified. A successful image build alone does not prove a healthy deployed app.

## Deployment boundary

- Production deploys are started manually from GitHub Actions → `fly-deploy` for the intended `main` revision. Merging a PR does not deploy.
- Do not run `fly deploy`, change Fly secrets, scale/restart machines, alter DNS/certificates, or edit the Fly app configuration unless the owner explicitly authorizes that production action.
- Do not use Render as the production deployment target. Any Render-related connector or reference is legacy/optional tooling, not the current production host.

## Known deployment facts

- Fly app: `vzgplattform`
- Primary region: `fra`
- Production URL: `https://horizon-platform.de`
- Configuration: `fly.toml`, `Dockerfile`
- Deployment workflow: `.github/workflows/fly-deploy.yml`
- Health endpoint: `/api/health`
