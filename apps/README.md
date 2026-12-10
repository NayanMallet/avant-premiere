# Applications

Les applications déployables du dépôt. Chacune a son `Dockerfile`, à construire
depuis la racine (`docker build -f apps/<app>/Dockerfile .`).

- `api` : l'API REST Fastify qui implémente le contrat de `packages/contract`.
  Elle compose les cas d'usage de `packages/core` avec les adaptateurs de
  `packages/infra` (`src/composition.ts`).
- `web` : le front Vue 3. Il ne parle au back que par HTTP, avec un client typé
  par le contrat ; en production, nginx sert les fichiers et relaie `/v1`.
  Couches : `app` → `pages` → `features` (par leur index) → `shared`.
- `worker` : les traitements asynchrones, tirés d'une file pg-boss rangée dans
  PostgreSQL : conversion de l'audio importé en AAC d'écoute et calcul de la
  forme d'onde. Il réutilise les cas d'usage de `packages/core` et a besoin de
  `ffmpeg` sur le `PATH`.

dependency-cruiser (`pnpm archi`) vérifie qu'aucune application n'en importe
une autre.
