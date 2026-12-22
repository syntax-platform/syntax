# syntax=docker/dockerfile:1
# Production Railway image for Syntax's course server (Hono + Drizzle + Postgres + MCP + WebSockets).
# Built from the repository root with parallel BuildKit stages so src/ edits never bust server npm ci cache.
# Railway only accepts cache mounts whose id is s/<service id>-<path>; this is syntax-server's, the same in Beta and Stable.
FROM node:26-bookworm-slim AS base
WORKDIR /app

# Stage 1: build @syntax-platform/course and prune devDependencies.
FROM base AS course-builder
COPY packages/course/package.json packages/course/package-lock.json ./packages/course/
RUN --mount=type=cache,id=s/24528d73-12fe-4145-8e78-341619dc4712-/root/.npm,target=/root/.npm \
  cd packages/course && npm ci --ignore-scripts --no-audit --no-fund
COPY packages/course ./packages/course
RUN cd packages/course && npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

# Stage 2: build the single-file MCP App UI bundle (dist/mcp-app/course-window-1.html).
# Served at ui://syntax/course-window-1.html.
FROM base AS mcp-app-builder
COPY package.json package-lock.json vite.mcp-app.config.ts tsconfig.json address.ts ./
# The card imports the built course package (its exports point at dist/), so take it from stage 1.
COPY --from=course-builder /app/packages/course ./packages/course
RUN --mount=type=cache,id=s/24528d73-12fe-4145-8e78-341619dc4712-/root/.npm,target=/root/.npm \
  npm ci --ignore-scripts --no-audit --no-fund
COPY src ./src
RUN npm run build:mcp-app

# Stage 3: install the production dependencies of the server and the MCP it mounts (isolated from src/ edits).
FROM base AS server-deps
COPY server/package.json server/package-lock.json ./server/
COPY packages/course/package.json ./packages/course/package.json
COPY packages/mcp/package.json packages/mcp/package-lock.json ./packages/mcp/
RUN --mount=type=cache,id=s/24528d73-12fe-4145-8e78-341619dc4712-/root/.npm,target=/root/.npm \
  cd server && npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
  && cd ../packages/mcp && npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=8787

COPY --chown=node:node --from=course-builder /app/packages/course/package.json ./packages/course/package.json
COPY --chown=node:node --from=course-builder /app/packages/course/dist ./packages/course/dist
COPY --chown=node:node --from=course-builder /app/packages/course/directions ./packages/course/directions
COPY --chown=node:node --from=course-builder /app/packages/course/node_modules ./packages/course/node_modules
COPY --chown=node:node --from=mcp-app-builder /app/dist/mcp-app/course-window-1.html ./dist/mcp-app/course-window-1.html
COPY --chown=node:node --from=server-deps /app/server/package.json ./server/package.json
COPY --chown=node:node --from=server-deps /app/server/node_modules ./server/node_modules
COPY --chown=node:node --from=server-deps /app/packages/mcp/package.json ./packages/mcp/package.json
COPY --chown=node:node --from=server-deps /app/packages/mcp/node_modules ./packages/mcp/node_modules
COPY --chown=node:node packages/mcp/src ./packages/mcp/src
COPY --chown=node:node server/src ./server/src
COPY --chown=node:node server/drizzle ./server/drizzle
COPY --chown=node:node server/tsconfig.json ./server/tsconfig.json
COPY --chown=node:node src/site/core/dev/reports ./src/site/core/dev/reports
COPY --chown=node:node courses ./courses

USER node
WORKDIR /app/server
EXPOSE 8787

CMD ["node", "src/main.ts"]
