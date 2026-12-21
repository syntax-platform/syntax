# syntax=docker/dockerfile:1
# Production Railway image for Syntax's course server (Hono + Drizzle + Postgres + MCP + WebSockets).
# Built from the repository root so @syntax-platform/course and the MCP Course Window HTML bundle
# build cleanly beside server/.
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY packages/course/package.json packages/course/package-lock.json ./packages/course/
RUN cd packages/course && npm ci --ignore-scripts --no-audit --no-fund

COPY packages/course ./packages/course
RUN cd packages/course && npm run build

# Build the single-file MCP App UI bundle (dist/mcp-app/course-window-1.html) served at ui://syntax/course-window-1.html.
COPY package.json package-lock.json vite.mcp-app.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY src ./src
RUN npm run build:mcp-app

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
COPY --from=builder /app/dist/mcp-app/course-window-1.html ./dist/mcp-app/course-window-1.html
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY server/src ./server/src
COPY server/drizzle ./server/drizzle
COPY server/tsconfig.json ./server/tsconfig.json
COPY src/site/core/dev/reports ./src/site/core/dev/reports
COPY courses ./courses

RUN chown -R node:node /app
USER node

WORKDIR /app/server
EXPOSE 8787

CMD ["node", "src/main.ts"]
