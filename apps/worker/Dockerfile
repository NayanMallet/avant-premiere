# syntax=docker/dockerfile:1
# Image du worker. Construire depuis la racine du dépôt :
#   docker build -f apps/worker/Dockerfile -t avant-premiere/worker .
#
# Comme l'API, le worker tourne sous tsx (les paquets exportent leurs sources).
# ffmpeg (et ffprobe) : seule image avec l'API à les embarquer.

FROM node:26-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS base
RUN npm install --global pnpm@12.28.0 && npm cache clean --force
WORKDIR /app

FROM base AS dependances
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm fetch --prod
COPY . .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --offline --frozen-lockfile --prod --ignore-scripts \
      --filter "@avant-premiere/worker..."

FROM node:26-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS execution
# npm et ses dépendances (tar…) ne servent qu'à installer : retirés de l'image
# exécutée, ils n'y laissent pas de vulnérabilités (Trivy).
RUN apk add --no-cache ffmpeg \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependances --chown=node:node /app /app
USER node
WORKDIR /app/apps/worker
# Vivant tant que le processus Node répond : pas de port HTTP à sonder.
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD pgrep -f "src/worker.ts" > /dev/null || exit 1
CMD ["node", "--import", "tsx", "src/worker.ts"]
