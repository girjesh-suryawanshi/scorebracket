# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm install -g npm@11.11.0 \
    && npm ci --no-audit --no-fund

COPY . .
RUN NODE_OPTIONS="--max-old-space-size=1536" npm run build

FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=4000

COPY --from=builder --chown=node:node /workspace/dist/web ./dist/web

USER node

EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:4000/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/web/server/server.mjs"]
