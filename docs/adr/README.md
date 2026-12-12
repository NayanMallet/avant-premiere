# Décisions d'architecture (ADR)

Chaque décision structurante est écrite ici au format
[MADR](https://adr.github.io/madr/), à partir de [`modele.md`](modele.md).
Une décision acceptée ne se modifie pas : on en écrit une nouvelle qui la remplace.

| #                                                            | Décision                                                               | Statut  |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- | ------- |
| [0001](0001-monorepo-pnpm-turborepo.md)                      | Un monorepo pnpm et Turborepo                                          | accepté |
| [0002](0002-architecture-hexagonale.md)                      | Une architecture hexagonale vérifiée en CI                             | accepté |
| [0003](0003-contrat-d-abord.md)                              | Le contrat d'abord : OpenAPI 3.1 comme source de vérité                | accepté |
| [0004](0004-vocabulaire-metier-francais.md)                  | Le métier en français, la technique en anglais                         | accepté |
| [0005](0005-versions-de-l-outillage.md)                      | Les versions de l'outillage en décembre 2026                           | accepté |
| [0006](0006-sessions-plutot-que-jwt.md)                      | Des sessions en base plutôt que des JWT                                | accepté |
| [0007](0007-invites-par-jeton-d-appareil.md)                 | Les invités reconnus par un jeton d'appareil                           | accepté |
| [0008](0008-erreurs-en-problem-details.md)                   | Toutes les erreurs en problem details (RFC 9457)                       | accepté |
| [0009](0009-routes-tirees-du-contrat.md)                     | Les routes, la validation et la sérialisation tirées du contrat        | accepté |
| [0010](0010-formulaires-sans-vee-validate.md)                | Des formulaires validés par zod, sans vee-validate                     | accepté |
| [0011](0011-pg-boss-plutot-que-redis.md)                     | Une file de tâches pg-boss plutôt que Redis                            | accepté |
| [0012](0012-stockage-s3-et-url-signees.md)                   | Un stockage S3 privé, lu par URL signées de 5 minutes                  | accepté |
| [0013](0013-chaine-de-traitement-audio.md)                   | La chaîne audio : ffprobe, ffmpeg, forme d'onde calculée en Node       | accepté |
| [0014](0014-jetons-de-partage-chiffres.md)                   | Les jetons de partage : empreinte SHA-256 et copie chiffrée            | accepté |
| [0015](0015-ecoutes-et-segments-idempotents.md)              | Les écoutes : compteur conditionnel et segments idempotents            | accepté |
| [0016](0016-acces-d-un-proche-et-avis-a-l-aveugle.md)        | L'accès d'un proche aux avis et l'avis à l'aveugle                     | accepté |
| [0017](0017-votes-uniques-et-sondages-a-l-aveugle.md)        | Un vote par personne garanti par la base, sondages à l'aveugle         | accepté |
| [0018](0018-statistiques-calculees-depuis-les-passages.md)   | Des statistiques calculées dans le domaine, depuis les passages        | accepté |
| [0019](0019-projets-et-verrou-de-tracklist.md)               | Un son dans plusieurs projets, tracklist verrouillée (R8)              | accepté |
| [0020](0020-ce-qu-ouvre-un-lien-de-projet.md)                | Ce qu'ouvre un lien de projet : sons non écartés et prêts              | accepté |
| [0021](0021-jauge-de-stockage-mesuree-dans-le-stockage.md)   | La jauge de stockage mesurée dans le stockage objet                    | accepté |
| [0022](0022-suppression-du-compte-differee-et-annulable.md)  | Suppression du compte différée, annulable, liens coupés aussitôt       | accepté |
| [0023](0023-export-des-donnees-en-archive-zip.md)            | L'export des données : une archive ZIP préparée par le worker          | accepté |
| [0024](0024-suivi-du-proche-a-l-ouverture-du-lien.md)        | L'écran 16 : le suivi du proche joint à l'ouverture du lien            | accepté |
| [0025](0025-l-artiste-ecoute-ses-versions-dans-le-studio.md) | L'artiste écoute ses versions par une URL signée réservée              | accepté |
| [0026](0026-apercu-des-sons-dans-la-liste.md)                | L'aperçu des chiffres d'un son joint à la liste                        | accepté |
| [0027](0027-suppression-logique-des-liens.md)                | Supprimer un lien de partage le masque, sans effacer ses écoutes       | accepté |
| [0028](0028-vue-invitee-et-sons-publics.md)                  | La page d’un artiste vue par un invité, et ses sons publics écoutables | accepté |
| [0029](0029-strategie-de-tests-et-fuzzing.md)                | La stratégie de tests, et le contrat éprouvé par fuzzing               | accepté |
| [0030](0030-durcissement-owasp-et-conservation.md)           | Limite par lien, journaux pseudonymisés, purge des jetons              | accepté |
| [0031](0031-charge-et-budgets-de-performance.md)             | La charge mesurée avec k6, des budgets bloquants en CI                 | accepté |
| [0032](0032-supervision-par-sonde-externe.md)                | La supervision par une sonde externe qui ouvre des incidents           | accepté |
| [0033](0033-identite-visuelle-logos-et-polices.md)           | Logos dans le bundle ; polices par Fontshare (remplacé par 0034)       | accepté |
| [0034](0034-polices-auto-hebergees.md)                       | Les polices servies par l'application, téléchargées au build           | accepté |
