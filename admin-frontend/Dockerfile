# syntax=docker/dockerfile:1

# ── Base: Node 20 + pnpm ─────────────────────────────────────────────────────
FROM node:20-slim AS base

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@9.15.9

WORKDIR /app

# ── Development ───────────────────────────────────────────────────────────────
# Used by docker-compose.yml for hot-reload local development.
# Source is bind-mounted by docker-compose, so changes on the host are
# reflected immediately without rebuilding the image.
FROM base AS dev
# Install dependencies in a separate layer so they are cached unless
# package.json / pnpm-lock.yaml change.
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
# Copy source (serves as fallback when running the image without a bind-mount)
COPY . .
EXPOSE 3000
CMD ["pnpm", "dev"]

# ── Production ────────────────────────────────────────────────────────────────
# Builds the Next.js app and serves it with `next start`.
# Used by docker-compose.prod.yml for testing a production-like build locally.
FROM base AS production
ENV NEXT_TELEMETRY_DISABLED=1
# Install all dependencies (devDependencies are required for `next build`)
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
# Copy application source
COPY . .
# Build the Next.js application
RUN pnpm build && pnpm prune --prod
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "start"]
