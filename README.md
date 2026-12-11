# Avant-première

Avant-première permet à un artiste de **faire écouter ses sons inédits** à ses
proches par **lien privé**, puis de transformer leurs écoutes, commentaires et
votes en **statistiques utiles** pour choisir les sons de son EP ou de son album.
Les proches écoutent sur mobile, avec ou sans compte, changent de version en
pleine écoute, commentent à la seconde près et votent entre les versions.

Projet fil rouge du module « Web Services · Concevoir une API REST »
(Mastère 2, certification RNCP39583).

## État

**Jalon M4** : commentaires horodatés et sondages. Sous le lecteur, un proche
choisit d'apparaître sous son prénom ou en anonyme, commente l'instant écouté
et retrouve les commentaires triés par moment ; à l'aveugle, il ne voit ceux
des autres qu'après avoir donné son avis. L'artiste crée un sondage entre deux
à quatre versions ou extraits (écran 14), le joint à un lien, lit les
résultats et le clôt ; un proche vote une fois et peut changer d'avis. Le
lecteur de l'écran 1 suit désormais la maquette. Écrans 1 et 14.

M3 a livré le partage par lien privé, l'écoute comptée et l'écran 13 ;
M2, l'import des sons et de leurs versions, le stockage S3 et le
worker de conversion ; M1, les comptes, les sessions et les invités ; M0, le dépôt,
l'outillage et le contrat OpenAPI 3.1 complet ([plan](docs/pilotage/plan.md)).

## Démarrer

Prérequis : Node.js 26 (`.nvmrc`), pnpm 12, Docker, et `ffmpeg` sur le `PATH`
pour le worker (`brew install ffmpeg` sur macOS).

Sur un poste resté en Node 22 : `nvm install` (ou `fnm use`) lit `.nvmrc` et
installe la 26 à côté, sans toucher aux autres projets. Le dépôt n'est vérifié
qu'en Node 26 (`engines`, CI).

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
pnpm dev                          # API sur :3000, worker, web sur http://localhost:5173
```

**Tout en conteneurs** (images de production) : l'API refuse alors de démarrer
sans `CLE_CHIFFREMENT_JETONS` dans `.env` (la commande pour la générer est dans
`.env.example`). En développement, une clé publique est prise par défaut.

```sh
docker compose -f deploy/docker-compose.yml --env-file .env --profile app up -d --build
```

- Application : http://localhost:5173 (dev) ou http://localhost:8080 (conteneurs)
- Mailpit (e-mails, liens de connexion) : http://localhost:8025
- Console du stockage S3 (RustFS) : http://localhost:9001

## Commandes

| Commande                                               | Effet                                                                                                          |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `pnpm verify`                                          | Tout ce que vérifie la CI : format, lint, typage, architecture, contrat, knip, tests                           |
| `pnpm dev`                                             | API, worker et web en développement (rechargement à chaud)                                                     |
| `pnpm migrer`                                          | Applique les migrations SQL de `packages/infra/drizzle`                                                        |
| `pnpm test`                                            | Tests (Vitest) avec couverture                                                                                 |
| `pnpm --filter @avant-premiere/infra test:integration` | Dépôts et migrations sur un vrai PostgreSQL (Testcontainers, Docker requis)                                    |
| `pnpm --filter @avant-premiere/e2e e2e`                | Parcours Playwright et passe axe sur l'application lancée ([détails](tests/e2e))                               |
| `pnpm lint` · `pnpm format`                            | ESLint · Prettier                                                                                              |
| `pnpm contrat:lint`                                    | Spectral (règles OpenAPI, OWASP, règles maison) et Redocly                                                     |
| `pnpm --filter @avant-premiere/contract bundle`        | Réassemble `packages/contract/openapi.yaml` après une modification de `openapi/`                               |
| `pnpm --filter @avant-premiere/contract build`         | Types TypeScript et documentation HTML (`packages/contract/dist/docs/index.html`)                              |
| `pnpm archi`                                           | Vérifie la règle des dépendances (dependency-cruiser)                                                          |
| `pnpm changelog`                                       | Régénère `CHANGELOG.md` depuis les commits                                                                     |
| `pnpm fuzz`                                            | Fuzzing Schemathesis du contrat contre une API lancée avec `API_LIMITES_DEBIT=fuzzing` ([détails](tests/fuzz)) |
| `pnpm charge`                                          | Charge k6 (k6 requis ; API et worker lancés) ([détails](docs/performance/README.md))                           |
| `pnpm demo`                                            | Sème un compte et des données de démonstration par l'API (worker lancé)                                        |

## Structure

```
apps/
  api/           API REST Fastify : routes tirées du contrat, problem details,
                 cookies de session, limites de débit ; racine de composition
  worker/        traitements de fond tirés de la file pg-boss : copie d'écoute
                 AAC (ffmpeg) et forme d'onde
  web/           front Vue 3 : shadcn-vue, Tailwind v4, TanStack Query
packages/
  core/          domaine et cas d'usage (TypeScript pur, ports)
  infra/         adaptateurs : PostgreSQL (Drizzle), argon2id, jetons, e-mails,
                 stockage S3, ffprobe/ffmpeg, file pg-boss
  contract/      contrat OpenAPI 3.1 : sources par domaine, document assemblé,
                 règles Spectral, table v1.1 en CSV, test de conformité, types
  tooling/       presets partagés : tsconfig, ESLint, Prettier, Vitest
tests/e2e/       parcours Playwright et passe d'accessibilité axe
tests/fuzz/      fuzzing Schemathesis du contrat
tests/charge/    scénario de charge k6 (écoutes)
deploy/          docker compose (services, et profil app : API, worker et web),
                 demo/ (données de démonstration)
docs/            adr/, architecture/, pilotage/, securite/, performance/,
                 rgpd/, exploitation/, recette/, certification/
```

## Références

- **Contrat** : [`packages/contract/openapi.yaml`](packages/contract/openapi.yaml),
  documentation publiée sur GitHub Pages ; table source :
  [feuille du contrat](https://claude.ai/artifact/KA5DW3Bjgxxe9HNuJxA64n).
- **Maquette** (17 écrans) : https://claude.ai/artifact/Uy54tS2v2UV6x5pcf3Z9Zq
- **Décisions** : [`docs/adr/`](docs/adr/README.md) ·
  **Écarts relevés** : [`docs/pilotage/ecarts-contrat-maquette.md`](docs/pilotage/ecarts-contrat-maquette.md)
- **Contribuer** : [`CONTRIBUTING.md`](CONTRIBUTING.md)
