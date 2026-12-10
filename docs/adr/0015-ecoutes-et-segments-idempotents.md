# 0015. Les écoutes : un compteur décrémenté sous condition et des segments idempotents

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Un partage limite le nombre d'écoutes (`ecoutesMax`). Deux proches qui
lancent le son au même instant ne doivent pas dépasser la limite. Ensuite,
les statistiques (M5) ont besoin de savoir quels passages du son ont été
joués, version par version, sur des réseaux mobiles instables : un envoi
perdu sera renvoyé, et ne doit jamais être compté deux fois (R13).

## Options envisagées

1. Lire le compteur puis l'incrémenter, avec un verrou applicatif.
2. Une seule requête conditionnelle : `UPDATE … SET ecoutes_utilisees =
ecoutes_utilisees + 1 WHERE … AND (ecoutes_max IS NULL OR
ecoutes_utilisees < ecoutes_max) RETURNING`.
3. Pour les passages : un événement par seconde jouée.
4. Pour les passages : des segments numérotés, envoyés toutes les 10 s.

## Décision

Options 2 et 4.

- `POST /ecoutes` ouvre l'écoute dans une unité de travail : si la requête
  conditionnelle ne touche aucune ligne, c'est `410 ecoutes-max-atteint`.
  Ouvrir le lien (`GET /partages/{jeton}`) ne compte rien.
- `PUT /ecoutes/{id}/segments/{numero}` : le numéro vient du client, la
  clé primaire `(ecoute_id, numero)` et `ON CONFLICT DO NOTHING` rendent le
  renvoi sans effet. Un premier envoi répond `201`, un renvoi identique `204`, un
  contenu différent sous le même numéro `409 segment-different`.
- Le lecteur (front) garde une file ordonnée : une coupure réseau garde le
  segment pour le prochain envoi, un refus de l'API l'écarte. Changer de
  version envoie d'abord ce qui a été joué avec l'ancienne, puis reprend au
  même instant avec la nouvelle URL de flux.
- Une URL de flux expirée (5 minutes, ADR 0012) est renouvelée par
  `GET /ecoutes/{id}` quand l'élément audio signale une erreur.

## Conséquences

- Positives : pas de dépassement sous concurrence, sans verrou ; les
  statistiques reposent sur des données sans doublon ; 6 requêtes par minute
  d'écoute au lieu de 60.
- Négatives : jusqu'à 10 s de lecture perdue si l'onglet se ferme ; le
  numéro tenu côté client oblige à reprendre au `segmentSuivant` renvoyé
  par l'API.

## Liens

- `packages/core/src/application/ecoutes/`, `packages/infra/src/depots/ecoutes.ts`,
  `apps/web/src/features/ecoute/`, ADR 0012.
