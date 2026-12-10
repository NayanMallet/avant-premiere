# 0011. Une file de tâches pg-boss plutôt que Redis

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

L'import d'un son ne peut pas attendre la conversion de l'audio ni le calcul
de la forme d'onde : l'API répond `202 Accepted` dès que l'original est rangé,
et un processus à part fait le reste. Il faut une file de tâches fiable
(réessais, idempotence, reprise après un arrêt brutal) sans alourdir
l'exploitation d'un projet hébergé par une seule personne.

## Options envisagées

1. BullMQ sur Redis.
2. pg-boss, file rangée dans le PostgreSQL déjà en place.
3. Une table maison interrogée en boucle.

## Décision

Option 2, pg-boss 12, dans un schéma `pgboss` à part. Réglages communs
(`packages/infra/src/services/file-pg-boss.ts`) :

- politique `stately` et `singletonKey` = identifiant de la version : une même
  version ne peut pas être traitée deux fois en parallèle ;
- 3 réessais espacés de 30 s avec recul exponentiel, expiration à 15 min,
  historique gardé 7 jours ;
- à la dernière tentative, le worker fait passer la version en `echec` avec un
  message lisible par l'artiste, au lieu de la laisser en `traitement`.

Le core ne voit qu'un port `FileDeTaches.publier(nom, tache)` : la file se
remplace sans toucher aux cas d'usage.

## Conséquences

- Positives : aucun service de plus à surveiller ni à sauvegarder ; la sonde
  `/sante/pret` de l'API couvre la file ; les tâches profitent des
  sauvegardes de la base.
- Négatives : charge supplémentaire sur PostgreSQL (négligeable aux volumes
  visés) ; une publication n'est pas dans la même transaction que
  l'enregistrement de la version (pg-boss ouvre sa propre connexion). Une
  version restée en `traitement` sans tâche reste possible après une panne au
  mauvais moment ; une tâche planifiée de reprise est prévue avec la
  supervision (M6).

## Liens

- `packages/infra/src/services/file-pg-boss.ts`, `apps/worker/src/consommateurs.ts`,
  `packages/core/src/application/audio/traiter-audio.ts`.
