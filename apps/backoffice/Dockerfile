# backoffice image. Build from the repo root:
#   docker build -f apps/backoffice/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://<api-host>/api .
# NEXT_PUBLIC_API_URL is read by the browser, so Next.js bakes it in at build time: a new API address needs a rebuild.

FROM node:22-alpine AS build
WORKDIR /repo
ENV TURBO_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY . .
RUN pnpm install --frozen-lockfile
ARG NEXT_PUBLIC_API_URL=http://localhost:3001/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm turbo build --filter=@whitebank/backoffice...

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /repo/apps/backoffice/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/backoffice/.next/static ./apps/backoffice/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/backoffice/server.js"]
