# Deploying HORIZON to Fly.io (Frankfurt)

Files: `Dockerfile`, `fly.toml`, `.github/workflows/fly-deploy.yml`.
The app runs as one always-on machine (shared-cpu-2x, 2 GB, region `fra`). The image is
built on a GitHub runner, not on Fly, because `next build` needs about 6 GB of heap.

## One-time setup (owner)
1. The app `vzgplatform` already exists (created by Fly Launch); no need to create it.
2. Runtime secrets, set on Fly only (never in Git). Copy the names from the current host;
   at minimum `SUPABASE_SECRET_KEY` plus the existing AI/SMTP/cron keys the app already uses:
   `fly secrets set NAME=value ... -a vzgplatform`
3. The public `NEXT_PUBLIC_*` build values are in `fly.toml` `[build.args]` (no GitHub variables needed). `NEXT_PUBLIC_SITE_URL` is already set to `https://horizon-platform.de` in `fly.toml`.
4. GitHub repository **secret** `FLY_API_TOKEN`: `fly tokens create deploy -a vzgplatform`.
5. Run the `fly-deploy` workflow manually (Actions tab).

## Production status

Production is already served by Fly.io at `https://horizon-platform.de` from the
`vzgplatform` app in `fra`. The custom domain, Supabase Auth URLs, Google OAuth callback,
and `PRODUCTION_OPS_HORIZON_BASE_URL` should remain configured for this origin.

For routine releases, run the manual `fly-deploy` GitHub Actions workflow against the
intended `main` revision, then compare `/api/health`'s deployed revision with that
revision. A merge alone does not deploy. Do not follow the historical Render cutover
instructions or keep-Render step found in older documents.

## Notes
- Cron stays in GitHub Actions; no scheduler is needed on Fly.
- OCR (tesseract.js) fetches language data on first use. If the machine runs out of memory,
  scale up with `fly scale memory 4096`.
- Checked outside Docker: `pnpm install --frozen-lockfile`, `next build` (6 GB heap) and `next start` serving `/api/health` with 200. The Docker image itself and a real Fly deploy have not been run yet; the first deploy is the real test.

## Custom domain (horizon-platform.de)

1. `fly certs add horizon-platform.de -a vzgplatform` and `fly certs add www.horizon-platform.de -a vzgplatform`; `fly certs show horizon-platform.de -a vzgplatform` lists the DNS records to create.
2. DNS at the registrar: A and AAAA for the apex as shown by `fly ips list`/`fly certs show`; CNAME `www` to `vzgplatform.fly.dev`. `next.config.mjs` redirects `www.horizon-platform.de` to the apex (cookies are host-bound; otherwise Gmail connect fails with `state_invalid`).
3. `NEXT_PUBLIC_SITE_URL` in `fly.toml` is `https://horizon-platform.de` (inlined at build, so redeploy).
4. Supabase Auth: Site URL and Redirect URLs include the new domain.
5. Google Cloud OAuth: add `https://horizon-platform.de/api/integrations/google/callback` and set `HORIZON_GOOGLE_REDIRECT_URI` to it.
6. GitHub secret `PRODUCTION_OPS_HORIZON_BASE_URL` (environment `production-ops`) points to the new domain only after the site works there.
