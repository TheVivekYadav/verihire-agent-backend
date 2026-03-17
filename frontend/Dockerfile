# syntax=docker/dockerfile:1

# ── Base: Node 20 + pnpm ─────────────────────────────────────────────────────
FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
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
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
# Install all dependencies (devDependencies are required for `next build`)
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
# Copy application source
COPY . .
# Build the Next.js application
RUN pnpm build
EXPOSE 3000
CMD ["pnpm", "start"]
