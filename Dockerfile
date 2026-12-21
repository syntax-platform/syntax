# syntax=docker/dockerfile:1
# Production Railway image for Syntax's course server (Hono + Drizzle + Postgres + MCP + WebSockets).
# Built from the repository root so @syntax-platform/course builds cleanly beside server/.
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY packages/course/package.json packages/course/package-lock.json ./packages/course/
RUN --mount=type=cache,target=/root/.npm \
  cd packages/course && npm ci --no-audit --no-fund

COPY packages/course ./packages/course
RUN cd packages/course && npm run build && npm prune --omit=dev --no-audit --no-fund

COPY server/package.json server/package-lock.json ./server/
RUN --mount=type=cache,target=/root/.npm \
  cd server && npm ci --omit=dev --no-audit --no-fund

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
COPY server/tsconfig.json ./server/tsconfig.json

RUN chown -R node:node /app
USER node

WORKDIR /app/server
EXPOSE 8787

CMD ["node", "src/main.ts"]
