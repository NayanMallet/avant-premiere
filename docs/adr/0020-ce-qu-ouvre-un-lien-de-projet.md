# 0020. Ce qu'ouvre un lien de projet : les sons non écartés, prêts, dans l'ordre

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

La ligne 55 accepte une cible `projet` ; la ligne 57 rend alors `CibleProjet`
(40 sons au plus) et l'écran 5 montre « 6 sons à découvrir ». Le contrat ne dit
ni quels sons du projet un proche reçoit, ni comment les écoutes et les avis
vérifient qu'un son est couvert par le lien.

## Options envisagées

1. Seulement la tracklist (sons « retenu ») : rien à partager avant d'avoir décidé.
2. Tous les sons du projet, écartés compris.
3. Les sons non écartés (candidats et retenus) et prêts, dans l'ordre du projet,
   40 au plus ; la liste est relue à chaque ouverture du lien.
4. Une copie figée de la liste au moment du partage.

## Décision

Option 3.

- C'est avant de décider que l'artiste a besoin des avis : les candidats
  doivent pouvoir s'écouter ; un son écarté ne doit plus l'être.
- La liste n'est pas figée : écarter un son le retire aussitôt du lien, sans
  en créer un nouveau. Un son encore en traitement n'apparaît pas.
- Écoute (ligne 61), commentaires et votes passent par une même fonction,
  `sonIdsDuPartage` : un son hors de la liste répond 404, comme un son inconnu.
- Créer le lien exige au moins un son prêt (`409 son-pas-pret`).
- Le lien des commentaires devient un gabarit `/v1/sons/{sonId}/commentaires`.

## Conséquences

- Positives : une seule règle d'accès pour un son et pour un projet ;
  l'artiste garde la main sur ce qu'il montre après l'envoi du lien.
- Négatives : un proche peut voir un son disparaître de la liste entre deux
  visites ; ouvrir le lien relit les sons du projet (au plus 200).

## Liens

- `packages/core/src/application/partages/sons-du-partage.ts`,
  `packages/infra/drizzle/0005_partager-projets.sql`,
  `apps/web/src/features/ecoute/components/ProjetPartage.vue`, ADR 0019.
