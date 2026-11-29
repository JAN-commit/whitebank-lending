# API image. Build from the repo root: docker build -f apps/api/Dockerfile .
# On start the API runs pending migrations and upserts the seed reference data (main.ts), so no separate step is needed.

FROM node:22-alpine AS build
WORKDIR /repo
ENV TURBO_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm turbo build --filter=@whitebank/api...

FROM node:22-alpine AS runtime
WORKDIR /repo
ENV NODE_ENV=production
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
# Manifests first, then production dependencies only for the API and the workspace packages it uses.
COPY --from=build /repo/package.json /repo/pnpm-lock.yaml /repo/pnpm-workspace.yaml ./
COPY --from=build /repo/apps/api/package.json apps/api/
COPY --from=build /repo/packages packages
RUN pnpm install --frozen-lockfile --prod --filter=@whitebank/api... \
 && rm -rf packages/*/src
COPY --from=build /repo/apps/api/dist apps/api/dist
WORKDIR /repo/apps/api
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3001}/api/health" > /dev/null || exit 1
CMD ["node", "dist/main.js"]
