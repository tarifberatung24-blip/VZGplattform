# syntax=docker/dockerfile:1
#
# HORIZON production image for Fly.io (see docs/ops/FLY_DEPLOY.md).
# Debian (glibc), not Alpine: @napi-rs/canvas ships glibc prebuilt binaries.
FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# pnpm version comes from package.json "packageManager" via corepack.
RUN corepack enable && mkdir /app && chown node:node /app
USER node
WORKDIR /app

# devDependencies are needed for the build, so install with NODE_ENV unset.
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN NODE_ENV=development pnpm install --frozen-lockfile

COPY --chown=node:node . .

# NEXT_PUBLIC_* values are inlined into the client bundle at build time, so they
# must be build args. They are public by design; never pass secrets this way.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS=$NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS

# Not `pnpm build`: its script pins a smaller heap (see CLAUDE.md).
RUN NODE_OPTIONS=--max-old-space-size=6144 pnpm exec next build

# The deployed commit, shown by /api/health and /api/admin/status. Declared after the
# build so a new SHA does not invalidate the (slow) build layer. Not a secret.
ARG GIT_SHA=
ENV GIT_SHA=$GIT_SHA

EXPOSE 3000
CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
