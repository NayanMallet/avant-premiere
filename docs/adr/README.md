# Décisions d'architecture (ADR)

Chaque décision structurante est écrite ici au format
[MADR](https://adr.github.io/madr/), à partir de [`modele.md`](modele.md).
Une décision acceptée ne se modifie pas : on en écrit une nouvelle qui la remplace.

| #                                             | Décision                                                        | Statut  |
| --------------------------------------------- | --------------------------------------------------------------- | ------- |
| [0001](0001-monorepo-pnpm-turborepo.md)       | Un monorepo pnpm et Turborepo                                   | accepté |
| [0002](0002-architecture-hexagonale.md)       | Une architecture hexagonale vérifiée en CI                      | accepté |
| [0003](0003-contrat-d-abord.md)               | Le contrat d'abord : OpenAPI 3.1 comme source de vérité         | accepté |
| [0004](0004-vocabulaire-metier-francais.md)   | Le métier en français, la technique en anglais                  | accepté |
| [0005](0005-versions-de-l-outillage.md)       | Les versions de l'outillage en décembre 2026                    | accepté |
| [0006](0006-sessions-plutot-que-jwt.md)       | Des sessions en base plutôt que des JWT                         | accepté |
| [0007](0007-invites-par-jeton-d-appareil.md)  | Les invités reconnus par un jeton d'appareil                    | accepté |
| [0008](0008-erreurs-en-problem-details.md)    | Toutes les erreurs en problem details (RFC 9457)                | accepté |
| [0009](0009-routes-tirees-du-contrat.md)      | Les routes, la validation et la sérialisation tirées du contrat | accepté |
| [0010](0010-formulaires-sans-vee-validate.md) | Des formulaires validés par zod, sans vee-validate              | accepté |

À venir avec les jalons suivants : pg-boss plutôt que Redis, stockage S3 et
URL signées, chaîne de traitement audio, définitions des statistiques et score
de classement, stratégie de tests.
