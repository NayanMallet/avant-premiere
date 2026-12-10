# Parcours de bout en bout

Playwright pilote Chromium sur l'application complète (front, API, worker,
PostgreSQL, RustFS) et passe [axe](https://github.com/dequelabs/axe-core) sur
chaque écran traversé : règles WCAG 2.2 A et AA, socle du RGAA 4.1. Une
violation fait échouer le parcours.

| Parcours          | Écrans             | Ce qui est vérifié                                                    |
| ----------------- | ------------------ | --------------------------------------------------------------------- |
| `compte.spec.ts`  | 15, 15 bis, studio | inscription, déconnexion, reconnexion ; axe en thème sombre et clair  |
| `sons.spec.ts`    | 6, 7, 8, 9         | import d'un WAV, conversion par le worker, infos, seconde version, R5 |
| `partage.spec.ts` | 4, 1, 13           | lien privé, écoute en invité, changement de version, désactivation    |
| `avis.spec.ts`    | 14, 4, 1           | sondage, commentaire horodaté, avis à l'aveugle, vote, clôture        |

## Lancer en local

```sh
docker compose -f deploy/docker-compose.yml --env-file .env up -d
pnpm migrer
pnpm --filter @avant-premiere/e2e exec playwright install chromium   # une fois
pnpm --filter @avant-premiere/e2e e2e
```

Playwright démarre l'API et le front s'ils ne tournent pas déjà, et lance le
worker pour la durée des parcours (`E2E_WORKER_EXTERNE=1` si un worker tourne
déjà). `ffmpeg` doit être sur le `PATH`. `CHEMIN_CHROMIUM` désigne un Chromium
déjà installé, à la place de celui de Playwright.

L'API limite les inscriptions à 5 par minute et par adresse IP : relancer les
parcours plus de deux fois dans la minute renvoie `429`.
