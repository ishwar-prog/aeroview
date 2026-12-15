# syntax=docker/dockerfile:1
# One image runs the whole product: the API and the built website, on one port.

# 1. Build the website
FROM node:22-alpine AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. Build the API
FROM node:22-alpine AS api
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/ ./
RUN npm run build && npm prune --omit=dev

# 3. Small runtime image (no build tools, no dev dependencies, not root)
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=web /app/dist ./dist
COPY --from=api /app/server/dist ./server/dist
COPY --from=api /app/server/node_modules ./server/node_modules
COPY server/package.json ./server/package.json
USER node
WORKDIR /app/server
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- http://127.0.0.1:${PORT:-8787}/healthz || exit 1
CMD ["node", "dist/index.js"]