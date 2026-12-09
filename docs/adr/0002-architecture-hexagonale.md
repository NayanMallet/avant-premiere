# 0002. Une architecture hexagonale vérifiée en CI

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

Les règles métier (R1 à R21) sont le cœur du projet et doivent chacune être
prouvée par un test. Si elles vivent dans les contrôleurs Fastify, les requêtes
Drizzle ou les composants Vue, chaque test demande une base, un serveur ou un
navigateur, et la règle se disperse.

## Options envisagées

1. Couches classiques (contrôleurs, services, dépôts) sans contrainte vérifiée.
2. Architecture hexagonale (ports et adaptateurs), règle des dépendances vérifiée.
3. Hexagonale avec un conteneur d'injection (tsyringe, InversifyJS).

## Décision

Option 2, sans conteneur : chaque application a une racine de composition
explicite qui construit les cas d'usage en leur passant leurs ports.

```
apps/api, apps/worker  →  packages/infra  →  packages/core
apps/api, apps/worker  →  packages/core
apps/web               →  packages/contract (types seulement)
packages/core          →  rien
```

- `packages/core/domain` : entités, objets valeur qui se valident à la
  construction, services de domaine purs, erreurs métier.
- `packages/core/application` : un cas d'usage par fichier, les ports
  (interfaces) et les DTO.
- `packages/infra` : les adaptateurs (Drizzle, S3, pg-boss, argon2, e-mail,
  ffprobe…).

## Conséquences

- Positives : les règles métier se testent en millisecondes avec des faux en
  mémoire (`packages/core/test/fakes`) ; changer d'adaptateur ne touche pas le
  domaine ; le mémoire dispose d'un schéma de dépendances généré.
- Négatives : plus de fichiers et un peu de code de câblage. Accepté : c'est le
  prix de la testabilité, et la racine de composition reste lisible.
- La règle est vérifiée par dependency-cruiser (`pnpm archi`, en CI) et par
  `no-restricted-imports` dans `packages/core`. Une violation casse la CI.

## Liens

- `.dependency-cruiser.cjs`, `docs/architecture/`.
