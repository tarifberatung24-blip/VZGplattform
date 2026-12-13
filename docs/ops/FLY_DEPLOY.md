# Deploying HORIZON to Fly.io (Frankfurt)

Files: `Dockerfile`, `fly.toml`, `.github/workflows/fly-deploy.yml`.
The app runs as one always-on machine (shared-cpu-2x, 2 GB, region `fra`). The image is
built on a GitHub runner, not on Fly, because `next build` needs about 6 GB of heap.

## One-time setup (owner)
1. `fly apps create horizon-vzg` (or change `app` in `fly.toml` to the existing name).
2. Runtime secrets, set on Fly only (never in Git). Copy the names from the current host;
   at minimum `SUPABASE_SECRET_KEY` plus the existing AI/SMTP/cron keys the app already uses:
   `fly secrets set NAME=value ... -a horizon-vzg`
3. GitHub repository **variables** (public values): `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `..._ANON_KEY`), `NEXT_PUBLIC_SITE_URL`,
   and `NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS` if used.
4. GitHub repository **secret** `FLY_API_TOKEN`: `fly tokens create deploy -a horizon-vzg`.
5. Run the `fly-deploy` workflow manually (Actions tab).

## Cutover
- Check `https://<app>.fly.dev/api/health`, an upload and a letter explanation.
- Point the domain at Fly (`fly certs add <domain>`), then update the Supabase Auth
  Site URL / redirect URLs.
- Change the `production-ops` secret `PRODUCTION_OPS_HORIZON_BASE_URL` to the new origin so the
  06:00 UTC notifications cron and the affiliate reconcile keep calling the live app.
- After a few days of stable running, remove the old host.

## Notes
- Cron stays in GitHub Actions; no scheduler is needed on Fly.
- OCR (tesseract.js) fetches language data on first use. If the machine runs out of memory,
  scale up with `fly scale memory 4096`.
- Checked outside Docker: `pnpm install --frozen-lockfile`, `next build` (6 GB heap) and `next start` serving `/api/health` with 200. The Docker image itself and a real Fly deploy have not been run yet; the first deploy is the real test.
