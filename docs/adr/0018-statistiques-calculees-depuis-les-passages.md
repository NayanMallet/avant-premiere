# 0018. Des statistiques calculées dans le domaine, à partir des passages joués

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Les écrans 2, 3 et 9 et les lignes 51, 52, 75 et 76 demandent des chiffres :
écoutes, proches, taux d'écoute complète, réécoutes, rétention, pic, carte de
chaleur et classement des sons d'un projet. Le contrat nomme ces chiffres sans
les définir. R21 interdit de conclure avec moins de 5 proches. Depuis M3,
chaque écoute garde ses passages joués (segments idempotents, ADR 0015).

## Options envisagées

1. Des agrégats SQL (vues matérialisées, compteurs tenus à chaque segment).
2. Des fonctions pures du domaine qui calculent tout à partir des écoutes et
   de leurs passages ; l'infrastructure ne fait que les lire.
3. Un entrepôt analytique à part (ClickHouse, DuckDB).

## Décision

Option 2. Les définitions vivent dans `packages/core/src/domain/statistiques/`,
testées sans base :

- **Écoute complète** : l'union des passages couvre au moins 90 % de la durée.
- **Réécoute** : un passage qui recouvre d'au moins 1 s ce que la même écoute
  avait déjà joué.
- **Lectures par tranche** (carte de chaleur) : nombre de passages sur chaque
  seconde du son.
- **Rétention** : part des écoutes jouées qui ont atteint chaque tranche,
  1 000 points au plus.
- **Pic** : la fenêtre de 15 s la plus jouée ; à égalité, la première.
- **Assez de données (R21)** : au moins 5 proches distincts (comptes ou
  invités) ; en dessous, l'écran prévient au lieu de conclure.
- **Classement (ligne 51)** : chaque critère ramené sur 100. Rétention =
  part moyenne jouée ; réécoutes et votes rapportés au meilleur son du projet ;
  global = moyenne des trois. Les sons écartés n'entrent pas au classement ;
  à égalité, l'ordre du projet tranche.
- **Projet (ligne 52)** : écoutes additionnées, proches dédoublonnés, taux
  d'écoute complète pondéré par les écoutes jouées.

Les réponses portent `cache-control: private, max-age=60` et un `ETag` : elles
sont propres à l'artiste et changent souvent.

## Conséquences

- Positives : une seule définition, testée à 100 % et expliquable à l'oral ;
  aucune donnée dupliquée à tenir à jour ; changer une règle ne demande pas de
  migration.
- Négatives : le calcul relit toutes les écoutes de la période. Acceptable au
  volume visé (quelques centaines de proches par son) ; au-delà, mesurer en
  M9 (k6) puis précalculer par jour, sans changer les définitions.

## Liens

- `packages/core/src/domain/statistiques/`, `packages/infra/src/depots/statistiques.ts`,
  `apps/api/src/routes/statistiques.ts`, ADR 0015, écarts Q3, Q5 et Q7.
