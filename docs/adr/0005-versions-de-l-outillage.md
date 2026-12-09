# 0005. Les versions de l'outillage en décembre 2026

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

Le brief demande les versions stables actuelles, figées. En décembre 2026,
plusieurs outils ont une version récente qui casse la chaîne, ou ont changé de
modèle de distribution.

## Décision

| Outil              | Version            | Pourquoi                                                                                                                                                     |
| ------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node.js            | 26.15.0 (`.nvmrc`) | LTS active (« Lithium »). Node 26 ne fournit plus corepack : pnpm s'installe à part (`npm i -g pnpm@12.28.0`), et le champ `packageManager` fige la version. |
| pnpm               | 12.28.0            | Dernière stable ; `allowBuilds` refuse les scripts d'installation par défaut.                                                                                |
| TypeScript         | 6.0.3              | TypeScript 7 (compilateur natif) est sorti, mais typescript-eslint ne le prend pas encore en charge (`<6.1`). Renovate bloque TS en 6.x jusqu'à ce support.  |
| ESLint             | 10.16              | Flat config seule ; typescript-eslint 8.75, import-x 4.19, unicorn 80.                                                                                       |
| openapi-typescript | 7.13               | Déclare `typescript ^5` mais fonctionne avec la 6 : dérogation explicite dans `pnpm-workspace.yaml`.                                                         |
| PostgreSQL         | 18.7               | PostgreSQL 19.0 vient de sortir ; on attend la première version corrective (19.1) pour migrer.                                                               |
| Stockage S3 local  | RustFS 1.0.7       | MinIO a archivé son édition communautaire et ne publie plus d'images. RustFS (Apache 2.0) reprend l'API S3, les URL signées et une console.                  |
| Redocly CLI        | 2.88               | Télémétrie coupée (`telemetry: off`, script `@scarf/scarf` refusé).                                                                                          |

## Conséquences

- Les installations sont reproductibles (`saveExact`, `pnpm-lock.yaml`,
  `--frozen-lockfile` en CI).
- Renovate propose les mises à jour chaque lundi ; les majeures se relisent à la
  main ; TypeScript 7 sera adopté par une nouvelle ADR.
- En production, le stockage reste n'importe quel service compatible S3 : seul
  l'adaptateur `StockageFichiers` le connaît.
