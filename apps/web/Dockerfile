# syntax=docker/dockerfile:1
# Image du front : fichiers statiques servis par nginx, qui relaie /v1 vers l'API.
# Construire depuis la racine du dépôt :
#   docker build -f apps/web/Dockerfile -t avant-premiere/web .

# L'image officielle 26.15 n'est pas encore publiée : 26.x épinglée par empreinte (Renovate).
FROM node:26-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS construction
RUN npm install --global pnpm@12.28.0 && npm cache clean --force
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm fetch
COPY . .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --offline --frozen-lockfile --ignore-scripts --filter "@avant-premiere/web..."
# Satoshi et Clash Display, servies par l'image (ADR 0033) : sans elles, le build
# échoue (POLICES_OBLIGATOIRES=0 pour construire quand même, en police système).
ARG POLICES_OBLIGATOIRES=1
RUN POLICES_OBLIGATOIRES=$POLICES_OBLIGATOIRES sh apps/web/scripts/polices.sh
# Le typage est vérifié en CI (vue-tsc) ; ici, seulement le bundle.
RUN pnpm --filter @avant-premiere/web exec vite build

FROM nginxinc/nginx-unprivileged:1.31-alpine AS execution
# L'image publiée suit l'Alpine de sa sortie : paquets système mis à jour au
# build pour ne pas livrer de vulnérabilités déjà corrigées (Trivy).
USER root
RUN apk upgrade --no-cache
USER 101
# envsubst ne remplace que S3_URL_PUBLIQUE : les variables de nginx ($uri…) restent.
ENV NGINX_ENVSUBST_FILTER=^S3_URL_PUBLIQUE$ \
    S3_URL_PUBLIQUE=http://localhost:9000
COPY apps/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=construction /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
