# 0024. L'écran 16 : le suivi du proche joint à l'ouverture du lien

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

L'écran 16 de la maquette, « Invité qui revient », accueille un proche sans
compte qui rouvre son lien : « Bon retour, Chloé », reprendre le dernier son,
où il en est sur chaque son, et « Garde tes sons » (créer un compte avec son
seul e-mail). La ligne 16 du contrat (bibliothèque) exige un compte et ne
porte pas le lien par lequel réécouter (Q11). D'où viennent ces données pour
un invité ?

## Options envisagées

1. Brancher l'écran sur la ligne 16 : impossible sans compte, et rien ne relie
   un élément à son lien.
2. Une nouvelle opération `GET /partages/{jeton}/suivi` : un aller-retour de
   plus à chaque ouverture, une ligne hors de la table du contrat.
3. Joindre un champ `suivi` à la réponse de la ligne 57 (`GET /partages/{jeton}`),
   calculé pour la personne reconnue par son cookie d'invité ou sa session.

## Décision

Option 3. `suivi` est obligatoire et nullable : null pour une requête anonyme
ou un invité arrivé par un autre lien (le cookie vaut pour un seul partage).
Il donne, pour chaque son du lien, la reprise (version et position de la
dernière écoute), l'écoute complète (au moins 90 % couverts, le seuil des
statistiques, ADR 0018) et le nombre de commentaires, puis le vote et le
dernier son écouté. `inviteId` dit s'il reste un invité à rattacher : « Garde
tes sons » appelle la ligne 1 en auditeur avec `jetonInvite`.

## Conséquences

- Positives : un seul appel à l'ouverture ; aucune opération nouvelle ; un GET
  qui ne modifie toujours rien.
- Négatives : la réponse dépend désormais du cookie. Elle part en
  `Cache-Control: private, no-store` dès qu'il y a un suivi, pour qu'aucun
  cache partagé ne la serve à quelqu'un d'autre. Le champ est à reporter dans
  le contrat v1.2 (écart M7a).

## Liens

- `packages/core/src/application/ecoutes/suivi-du-partage.ts`,
  `apps/api/src/routes/partages.ts`,
  `apps/web/src/features/ecoute/components/InviteQuiRevient.vue`.
