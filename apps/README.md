# Applications

Ce dossier accueillera les applications déployables à partir du jalon M1 :

- `api` : l'API REST Fastify qui implémente le contrat de `packages/contract` ;
- `worker` : les traitements asynchrones (transcodage, statistiques) ;
- `web` : le front Vue 3.

Il est versionné dès M0 pour que `pnpm archi` (dependency-cruiser) le trouve en CI.
