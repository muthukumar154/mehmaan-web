# syntax=docker/dockerfile:1.7
#
# mehmaan-web: Next.js standalone server.
#
#   docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t mehmaan-web .
#   docker run -p 3001:3001 mehmaan-web
#
# Targets:
#   runtime (default)  the hotel app, port 3001
#   retail             the shop app (apps/retail), port 3003
#
# NEXT_PUBLIC_API_URL is compiled into the browser bundle, so build one image
# per environment. API_INTERNAL_URL is how the web server itself reaches the
# API (the booking-page rewrite); it defaults to NEXT_PUBLIC_API_URL.

ARG NODE_VERSION=24-bookworm-slim

FROM node:${NODE_VERSION} AS base
# Slow registries: generous timeouts and retries (pnpm also checks every
# package's metadata against its supply-chain policy).
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true \
    npm_config_fetch_timeout=300000 \
    npm_config_fetch_retries=5 \
    NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@11.9.0
WORKDIR /app

# ── Packages and sources, shared by both apps ─────────────────────────────
FROM base AS source
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile
COPY . .

# ── Shop app (apps/retail) ────────────────────────────────────────────────
FROM source AS build-retail
ARG NEXT_PUBLIC_API_URL=http://localhost:3000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm build:retail

FROM base AS retail
ENV NODE_ENV=production \
    PORT=3003 \
    HOSTNAME=0.0.0.0
# Traced from the repository root, so the server sits at apps/retail/server.js.
COPY --from=build-retail --chown=node:node /app/apps/retail/.next/standalone ./
COPY --from=build-retail --chown=node:node /app/apps/retail/.next/static ./apps/retail/.next/static
USER node
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3003)+'/login').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/retail/server.js"]

# ── Hotel app. Keep last: it is the default target ────────────────────────
FROM source AS build
ARG NEXT_PUBLIC_API_URL=http://localhost:3000
ARG API_INTERNAL_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    API_INTERNAL_URL=$API_INTERNAL_URL
RUN pnpm build

FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3001 \
    HOSTNAME=0.0.0.0
# The standalone server does not serve public/ or .next/static unless they are
# copied next to it.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
