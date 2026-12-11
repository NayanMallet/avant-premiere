# Table du contrat (v1.2 du 11 décembre 2026)

Copie en CSV des onglets de la feuille « Avant-première · Table des points d'entrée »
(la source de vérité, tenue avec le cours). Le CSV rend chaque changement de la
table lisible dans une revue Git, et sert de référence au test de conformité
(`test/conformite-table.test.ts`) : chaque ligne V1 doit exister dans `openapi.yaml`
avec ses statuts et ses types d'erreur.

| Fichier                    | Onglet               |
| -------------------------- | -------------------- |
| `points-entree.csv`        | Points d'entrée      |
| `erreurs.csv`              | Erreurs              |
| `regles-metier.csv`        | Règles métier        |
| `journal-des-versions.csv` | Journal des versions |

Quand la feuille change : réexporter l'onglet, ajouter une ligne au journal des
versions, mettre à jour `openapi/`, puis relancer `pnpm --filter @avant-premiere/contract verify`.

La v1.2 n'ajoute qu'une ligne, la 87 (`DELETE /partages/{jeton}`, écart M7e) :
elle est à reporter dans la feuille.
