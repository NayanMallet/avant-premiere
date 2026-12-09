# Avant-première

Avant-première permet à un artiste de **faire écouter ses sons inédits** à ses
proches par **lien privé**, puis de transformer leurs écoutes, commentaires et
votes en **statistiques utiles** pour choisir les sons de son EP ou de son album.
Les proches écoutent sur mobile, avec ou sans compte, changent de version en
pleine écoute, commentent à la seconde près et votent entre les versions.

Projet fil rouge du module « Web Services · Concevoir une API REST »
(Mastère 2, certification RNCP39583).

## État

**Jalon M0** : dépôt, outillage qualité, contrat OpenAPI 3.1 complet (78
opérations V1, 8 V2 décrites), documentation générée, CI, pile Docker de
développement. L'API, le worker et le front arrivent à partir de M1
([plan](docs/pilotage/plan.md)).

## Démarrer

Prérequis : Node.js 26 (`.nvmrc`), pnpm 12, Docker.

```sh
npm install -g pnpm@12.28.0       # Node 26 ne fournit plus corepack
pnpm install
cp .env.example .env && docker compose -f deploy/docker-compose.yml --env-file .env up -d
```

- Mailpit (e-mails) : http://localhost:8025
- Console du stockage S3 (RustFS) : http://localhost:9001

## Commandes

| Commande                                        | Effet                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| `pnpm verify`                                   | Tout ce que vérifie la CI : format, lint, typage, architecture, contrat, knip, tests |
| `pnpm test`                                     | Tests (Vitest) avec couverture                                                       |
| `pnpm lint` · `pnpm format`                     | ESLint · Prettier                                                                    |
| `pnpm contrat:lint`                             | Spectral (règles OpenAPI, OWASP, règles maison) et Redocly                           |
| `pnpm --filter @avant-premiere/contract bundle` | Réassemble `packages/contract/openapi.yaml` après une modification de `openapi/`     |
| `pnpm --filter @avant-premiere/contract build`  | Types TypeScript et documentation HTML (`packages/contract/dist/docs/index.html`)    |
| `pnpm archi`                                    | Vérifie la règle des dépendances (dependency-cruiser)                                |
| `pnpm changelog`                                | Régénère `CHANGELOG.md` depuis les commits                                           |

## Structure

```
apps/            api (Fastify), worker (pg-boss), web (Vue 3) : à partir de M1
packages/
  contract/      contrat OpenAPI 3.1 : sources par domaine, document assemblé,
                 règles Spectral, table v1.1 en CSV, test de conformité, types
  tooling/       presets partagés : tsconfig, ESLint, Prettier, Vitest
deploy/          docker compose de développement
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
