# Avant-première

Avant-première permet à un artiste de **faire écouter ses sons inédits** à ses
proches par **lien privé**, puis de transformer leurs écoutes, commentaires et
votes en **statistiques utiles** pour choisir les sons de son EP ou de son album.
Les proches écoutent sur mobile, avec ou sans compte, changent de version en
pleine écoute, commentent à la seconde près et votent entre les versions.

Projet fil rouge du module « Web Services · Concevoir une API REST »
(Mastère 2, certification RNCP39583).

## État

**Jalon M1** : comptes, sessions par mot de passe et par lien e-mail, invités,
garde d'accès et limites de débit, de bout en bout : cœur métier
(`packages/core`), PostgreSQL (`packages/infra`), API Fastify tirée du contrat
(`apps/api`) et écrans de connexion et d'inscription (`apps/web`).
M0 a posé le dépôt, l'outillage et le contrat OpenAPI 3.1 complet
([plan](docs/pilotage/plan.md)).

## Démarrer

Prérequis : Node.js 26 (`.nvmrc`), pnpm 12, Docker.

```sh
npm install -g pnpm@12.28.0       # Node 26 ne fournit plus corepack
pnpm install
cp .env.example .env
```

**Développer sur le poste** : les services en conteneurs, l'API et le web en
local avec rechargement à chaud.

```sh
docker compose -f deploy/docker-compose.yml --env-file .env up -d
pnpm migrer                       # applique les migrations SQL
pnpm dev                          # API sur :3000, web sur http://localhost:5173
```

**Tout en conteneurs** (images de production) :

```sh
docker compose -f deploy/docker-compose.yml --env-file .env --profile app up -d --build
```

- Application : http://localhost:5173 (dev) ou http://localhost:8080 (conteneurs)
- Mailpit (e-mails, liens de connexion) : http://localhost:8025
- Console du stockage S3 (RustFS) : http://localhost:9001

## Commandes

| Commande                                               | Effet                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `pnpm verify`                                          | Tout ce que vérifie la CI : format, lint, typage, architecture, contrat, knip, tests |
| `pnpm dev`                                             | API et web en développement (rechargement à chaud)                                   |
| `pnpm migrer`                                          | Applique les migrations SQL de `packages/infra/drizzle`                              |
| `pnpm test`                                            | Tests (Vitest) avec couverture                                                       |
| `pnpm --filter @avant-premiere/infra test:integration` | Dépôts et migrations sur un vrai PostgreSQL (Testcontainers, Docker requis)          |
| `pnpm lint` · `pnpm format`                            | ESLint · Prettier                                                                    |
| `pnpm contrat:lint`                                    | Spectral (règles OpenAPI, OWASP, règles maison) et Redocly                           |
| `pnpm --filter @avant-premiere/contract bundle`        | Réassemble `packages/contract/openapi.yaml` après une modification de `openapi/`     |
| `pnpm --filter @avant-premiere/contract build`         | Types TypeScript et documentation HTML (`packages/contract/dist/docs/index.html`)    |
| `pnpm archi`                                           | Vérifie la règle des dépendances (dependency-cruiser)                                |
| `pnpm changelog`                                       | Régénère `CHANGELOG.md` depuis les commits                                           |

## Structure

```
apps/
  api/           API REST Fastify : routes tirées du contrat, problem details,
                 cookies de session, limites de débit ; racine de composition
  web/           front Vue 3 : shadcn-vue, Tailwind v4, TanStack Query
packages/
  core/          domaine et cas d'usage (TypeScript pur, ports)
  infra/         adaptateurs : PostgreSQL (Drizzle), argon2id, jetons, e-mails
  contract/      contrat OpenAPI 3.1 : sources par domaine, document assemblé,
                 règles Spectral, table v1.1 en CSV, test de conformité, types
  tooling/       presets partagés : tsconfig, ESLint, Prettier, Vitest
deploy/          docker compose (services, et profil app : API et web)
docs/            adr/, architecture/, pilotage/
```

## Références

- **Contrat** : [`packages/contract/openapi.yaml`](packages/contract/openapi.yaml),
  documentation publiée sur GitHub Pages ; table source :
  [feuille du contrat](https://claude.ai/artifact/KA5DW3Bjgxxe9HNuJxA64n).
- **Maquette** (17 écrans) : https://claude.ai/artifact/Uy54tS2v2UV6x5pcf3Z9Zq
- **Décisions** : [`docs/adr/`](docs/adr/README.md) ·
  **Écarts relevés** : [`docs/pilotage/ecarts-contrat-maquette.md`](docs/pilotage/ecarts-contrat-maquette.md)
- **Contribuer** : [`CONTRIBUTING.md`](CONTRIBUTING.md)
