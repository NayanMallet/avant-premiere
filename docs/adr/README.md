# Décisions d'architecture (ADR)

Chaque décision structurante est écrite ici au format
[MADR](https://adr.github.io/madr/), à partir de [`modele.md`](modele.md).
Une décision acceptée ne se modifie pas : on en écrit une nouvelle qui la remplace.

| #                                           | Décision                                                | Statut  |
| ------------------------------------------- | ------------------------------------------------------- | ------- |
| [0001](0001-monorepo-pnpm-turborepo.md)     | Un monorepo pnpm et Turborepo                           | accepté |
| [0002](0002-architecture-hexagonale.md)     | Une architecture hexagonale vérifiée en CI              | accepté |
| [0003](0003-contrat-d-abord.md)             | Le contrat d'abord : OpenAPI 3.1 comme source de vérité | accepté |
| [0004](0004-vocabulaire-metier-francais.md) | Le métier en français, la technique en anglais          | accepté |
| [0005](0005-versions-de-l-outillage.md)     | Les versions de l'outillage en décembre 2026            | accepté |

À venir avec les jalons suivants : erreurs en problem details, sessions plutôt
que JWT, invités par jeton d'appareil, pg-boss plutôt que Redis, stockage S3 et
URL signées, chaîne de traitement audio, définitions des statistiques et score
de classement, stratégie de tests.
