# 0026. L'aperçu des chiffres d'un son est joint à la liste

- Statut : accepté
- Date : 2026-12-11
- Décideurs : Nayan

## Contexte et problème

L'écran 6 de la maquette montre, pour chaque son, ses écoutes, ses
commentaires, son taux d'écoute complète, sa forme d'onde avec le pic et le
projet qui le contient, et mêle aux sons les EP et albums par date d'ajout. Le
contrat v1.1 ne donne rien de cela dans `GET /sons` (ligne 30) ni d'ordre de
date dans `GET /projets` (ligne 46).

## Options envisagées

1. Garder la liste nue et appeler, pour chaque son, les statistiques (ligne
   47), la version principale (ligne 39) et ses projets (ligne 35) : jusqu'à
   150 requêtes pour une page de 50 sons.
2. Joindre à `SonResume` un `apercu` calculé côté serveur, et à
   `ProjetResume` sa visibilité et sa date de création.

## Décision

Option 2 : `SonResume.creeLe` et `SonResume.apercu` (`ApercuSon`), puis
`ProjetResume.visibilite` et `ProjetResume.creeLe`, tous obligatoires. Le
serveur lit les écoutes et le nombre de commentaires de la page en deux
requêtes groupées ; l'aperçu porte sur toute la période et toutes les versions.

## Conséquences

- Positives : une seule requête par écran ; mêmes calculs (`pic`,
  `tauxEcouteComplete`) que l'écran 3, depuis le domaine.
- Négatives, et comment on les contient : la liste est plus lourde à calculer
  (versions et projets lus son par son, 50 sons au plus par page) ; champs à
  reporter en v1.2 (écart M7d). Les projets ne sont mêlés qu'en première page.

## Liens

Lignes 30 et 46, écart M7d, ADR 0018, recette RM-10 et RM-11.
