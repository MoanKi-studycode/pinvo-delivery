# ==============================================================================
# Stage 1: Builder — compile @sme/shared-contracts and @sme/api, prune prod deps
# ==============================================================================
FROM node:22-alpine AS builder

WORKDIR /workspace

RUN npm install -g pnpm@12.23.0

# Copy workspace manifests first for optimal Docker layer caching
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared-contracts/package.json ./packages/shared-contracts/
COPY apps/api/package.json ./apps/api/

RUN pnpm install --frozen-lockfile --filter @sme/api...

# Copy TypeScript sources and build shared-contracts + api
COPY packages/shared-contracts ./packages/shared-contracts
COPY apps/api ./apps/api

RUN pnpm --filter @sme/shared-contracts build \
    && pnpm --filter @sme/api build \
    && pnpm --filter @sme/api --prod deploy /prod/api

# Ensure compiled artifacts are present in the deployed production directory
RUN cp -r /workspace/apps/api/dist /prod/api/dist

# ==============================================================================
# Stage 2: Production Runner — minimal Node 22 Alpine image, non-root `node`
# ==============================================================================
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    NODE_OPTIONS=--max-old-space-size=384 \
    HOST=0.0.0.0 \
    PORT=3000

COPY --from=builder --chown=node:node /prod/api /app

USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1 || exit 1

CMD ["node", "dist/server.js"]
