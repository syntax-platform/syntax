# syntax=docker/dockerfile:1
# Production Railway image for Syntax's course server (Hono + Drizzle + Postgres + MCP + WebSockets).
# Built from the repository root with parallel BuildKit stages. Of the website it holds one file, the MCP's card.
# Its health check, restarts and watched files are set on that service: docs/running/railway.md, section 3.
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

# Stage 2: build the MCP's card, one HTML file made from the website's lesson parts.
FROM base AS card-builder
COPY package.json package-lock.json vite.mcp-app.config.ts tsconfig.json address.ts ./
COPY --from=course-builder /app/packages/course ./packages/course
RUN --mount=type=cache,id=s/24528d73-12fe-4145-8e78-341619dc4712-/root/.npm,target=/root/.npm \
  npm ci --ignore-scripts --no-audit --no-fund
COPY src ./src
RUN mkdir -p packages/mcp && npm run build:mcp-app

# Stage 3: install the production dependencies of the server and the MCP.
FROM base AS server-deps
COPY packages/mcp/package.json packages/mcp/package-lock.json ./packages/mcp/
COPY server/package.json server/package-lock.json ./server/
COPY packages/course/package.json ./packages/course/package.json
RUN --mount=type=cache,id=s/24528d73-12fe-4145-8e78-341619dc4712-/root/.npm,target=/root/.npm \
  cd server && npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
  && cd ../packages/mcp && npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=8787

COPY --chown=node:node --from=course-builder /app/packages/course/package.json ./packages/course/package.json
COPY --chown=node:node --from=course-builder /app/packages/course/dist ./packages/course/dist
COPY --chown=node:node --from=course-builder /app/packages/course/python/python.wasm ./packages/course/python/python.wasm
COPY --chown=node:node --from=course-builder /app/packages/course/java ./packages/course/java
COPY --chown=node:node --from=course-builder /app/packages/course/python-full ./packages/course/python-full
COPY --chown=node:node --from=course-builder /app/packages/course/node_modules ./packages/course/node_modules
COPY --chown=node:node --from=server-deps /app/packages/mcp ./packages/mcp
COPY --chown=node:node --from=card-builder /app/packages/mcp/card.html ./packages/mcp/card.html
COPY --chown=node:node --from=card-builder /app/packages/mcp/questions.html ./packages/mcp/questions.html
COPY --chown=node:node packages/mcp/src ./packages/mcp/src
COPY --chown=node:node packages/mcp/guidance ./packages/mcp/guidance
COPY --chown=node:node --from=server-deps /app/server/package.json ./server/package.json
COPY --chown=node:node --from=server-deps /app/server/node_modules ./server/node_modules
COPY --chown=node:node server/src ./server/src
COPY --chown=node:node server/drizzle ./server/drizzle
# How a lesson is said. The voice itself runs beside this server.
COPY --chown=node:node server/voice/profile.json ./server/voice/profile.json
COPY --chown=node:node server/tsconfig.json ./server/tsconfig.json
COPY --chown=node:node courses ./courses

USER node
WORKDIR /app/server
EXPOSE 8787

CMD ["node", "src/main.ts"]
