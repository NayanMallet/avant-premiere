# 0019. Un son dans plusieurs projets, une tracklist verrouillée par la validation

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Un projet (EP, album, single) rassemble des sons candidats. L'artiste décide
pour chacun : `candidat`, `retenu` ou `ecarte` ; les retenus, dans l'ordre,
forment la tracklist. R8 : une tracklist validée ne bouge plus tant qu'elle
n'est pas déverrouillée. La ligne 54 liste les projets d'un son, avec la
décision prise dans chacun.

## Options envisagées

1. Un son appartient à un seul projet (clé étrangère sur le son).
2. Une table de liaison `sons_du_projet (projet, son, décision, position)` :
   un son peut être candidat dans plusieurs projets.
3. Pour R8 : bloquer toute modification du projet validé.
4. Pour R8 : bloquer seulement la liste des sons et leurs décisions.

## Décision

Options 2 et 4.

- `PUT /projets/{id}/sons` remplace la liste entière dans une transaction :
  l'ordre envoyé devient la position ; doublon, son inconnu ou d'un autre
  artiste → 422. Une contrainte unique `(projet, position)` protège l'ordre.
- Valider exige au moins un son retenu et au plus 40 ; un projet validé
  répond `409` à `PUT …/sons` jusqu'au déverrouillage.
- Le titre, la date de sortie ou la pochette restent modifiables après
  validation : ils ne changent pas la tracklist.
- Supprimer un projet ne supprime pas ses sons (suppression en cascade de la
  seule liaison).

## Conséquences

- Positives : l'artiste compare un son dans deux projets sans le dupliquer ;
  le verrou protège ce qui compte (la liste) sans gêner les retouches.
- Négatives : remplacer toute la liste envoie plus que nécessaire (200 sons au
  plus, acceptable) ; deux onglets qui envoient la liste en même temps : le
  dernier gagne.

## Liens

- `packages/core/src/domain/projets/`, `packages/infra/drizzle/0004_ajouter-projets.sql`,
  `apps/web/src/features/projets/`, ADR 0018.
