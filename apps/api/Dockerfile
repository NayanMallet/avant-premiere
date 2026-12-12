# syntax=docker/dockerfile:1
# Image de l'API. Construire depuis la racine du dépôt :
#   docker build -f apps/api/Dockerfile -t avant-premiere/api .
#
# Les paquets du dépôt exportent leurs sources TypeScript (pas d'étape de build) :
# l'API tourne sous tsx, qui les transpile au chargement.

# L'image officielle 26.15 n'est pas encore publiée : 26.x épinglée par empreinte (Renovate).
FROM node:26-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS base
# Node 26 n'embarque plus corepack : pnpm est installé à la version du dépôt.
RUN npm install --global pnpm@12.28.0 && npm cache clean --force
WORKDIR /app

FROM base AS dependances
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm fetch --prod
COPY . .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --offline --frozen-lockfile --prod --ignore-scripts \
      --filter "@avant-premiere/api..."

FROM node:26-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS execution
# ffprobe lit la durée d'un fichier audio dès sa réception (R5).
# npm et ses dépendances (tar…) ne servent qu'à installer : retirés de l'image
# exécutée, ils n'y laissent pas de vulnérabilités (Trivy).
RUN apk add --no-cache ffmpeg \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependances --chown=node:node /app /app
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${API_PORT:-3000}/v1/sante" || exit 1
CMD ["node", "--import", "tsx", "src/serveur.ts"]
