# 0025. L'artiste écoute ses versions dans le studio

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

L'écran 3 de la maquette fait écouter le pic d'écoute et chaque version, et le
cadre du studio porte un mini-lecteur. Le contrat V1 ne donne aucune URL audio
à l'artiste : l'écoute d'un proche passe par son lien (ligne 58), et le
téléchargement d'un fichier (ligne 85) est prévu en V2.

## Options envisagées

1. Créer un partage caché pour que l'artiste s'écoute par le même chemin que
   ses proches.
2. Avancer la ligne 85 (téléchargement) en V1.
3. Ajouter à `Version` une URL d'écoute signée, remplie pour le propriétaire
   seulement.

## Décision

Option 3 : `Version.ecouteUrl`, obligatoire et nullable, signée pour une courte
durée comme la forme d'onde (ADR 0012), et null pour toute autre personne. Elle
ne fausse pas les statistiques (aucune écoute enregistrée) et ne crée aucun lien.

## Conséquences

- Positives : un seul lecteur côté studio (`shared/lecture/studio.ts`,
  `MiniLecteur.vue`) pour le pic, les versions et la suite des écrans.
- Négatives, et comment on les contient : un champ ajouté au contrat v1.1,
  consigné en écart M7c et à reporter en v1.2 ; l'URL expire, le lecteur
  relit la version une fois en cas d'erreur de lecture.

## Liens

Lignes 37 à 41 (versions), écart M7c, ADR 0012, recette RM-07 et RM-08.
