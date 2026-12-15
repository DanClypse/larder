# syntax=docker/dockerfile:1
# Larder server image for linux/amd64 and linux/arm64 (see "Deployment" in docs/DESIGN.md).

# Build stage: runs on the build machine's own architecture, since its output is plain
# JavaScript, CSS and HTML that every target runs.
FROM --platform=$BUILDPLATFORM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/domain/package.json packages/domain/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages/domain packages/domain
COPY apps apps
RUN npm run build:app

# Runtime stage: production dependencies of the server only, run as the unprivileged `node` user.
FROM node:24-slim
ENV NODE_ENV=production \
    LARDER_DATA_DIR=/data \
    LARDER_PORT=8080
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/domain/package.json packages/domain/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --workspace @larder/server \
    && npm cache clean --force
COPY --from=build /app/packages/domain/dist packages/domain/dist
COPY --from=build /app/apps/server/dist apps/server/dist
COPY --from=build /app/apps/web/dist apps/web/dist
# All state lives in /data, so replacing the container keeps the household's data (AC-66).
RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.LARDER_PORT}/api/v1/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/server/dist/main.js"]
