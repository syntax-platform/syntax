# syntax=docker/dockerfile:1
# Production Railway image for Syntax's course server (Hono + Drizzle + Postgres + MCP + WebSockets).
# Built from the repository root so @syntax-platform/course builds cleanly beside server/.
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY packages/course/package.json packages/course/package-lock.json ./packages/course/
RUN cd packages/course && npm ci --ignore-scripts --no-audit --no-fund

COPY packages/course ./packages/course
RUN cd packages/course && npm run build

COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev --no-audit --no-fund \
  && cd /app/packages/course && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:22-bookworm-slim AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8787

COPY --from=builder /app/packages/course/package.json ./packages/course/package.json
COPY --from=builder /app/packages/course/dist ./packages/course/dist
COPY --from=builder /app/packages/course/directions ./packages/course/directions
COPY --from=builder /app/packages/course/node_modules ./packages/course/node_modules
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY server/src ./server/src
COPY server/drizzle ./server/drizzle
# build.json names the release (server/src/build.ts). Only a release build has one; the [n] lets the copy go on without it.
COPY server/tsconfig.json server/build.jso[n] ./server/
COPY src/site/core/dev/reports ./src/site/core/dev/reports

RUN chown -R node:node /app
USER node

WORKDIR /app/server
EXPOSE 8787

CMD ["node", "src/main.ts"]
