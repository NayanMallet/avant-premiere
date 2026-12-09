# 0004. Le métier en français, la technique en anglais

- Statut : accepté
- Date : 2026-12-09
- Décideurs : Nayan

## Contexte et problème

Le contrat, la maquette et les échanges avec le jury sont en français : `sons`,
`partages`, `ecoutes`, `sondages`. Traduire ces mots dans le code (`Track`,
`Share`, `Poll`) crée deux vocabulaires pour les mêmes choses, et une traduction
à refaire à chaque lecture.

## Options envisagées

1. Tout en anglais dans le code.
2. Tout en français, y compris les mots techniques.
3. Le langage métier en français, le vocabulaire technique en anglais.

## Décision

Option 3, le langage omniprésent du domaine (DDD) :

- **Métier, en français sans accents**, identique au contrat : `Son`, `Version`,
  `Projet`, `Partage`, `Invite`, `Ecoute`, `Segment`, `Commentaire`, `Sondage`,
  `Vote`, `VoterDansSondage`, `DureeMs`, `TOLERANCE_DUREE_MS`.
- **Technique, en anglais** : `Repository`, `UseCase`, `Controller`, `Presenter`,
  `Port`, `Adapter`. Exemple : `SondageRepository`, `VoterDansSondageUseCase`.
- Fichiers en kebab-case, types en PascalCase, fonctions en camelCase,
  constantes de domaine nommées (aucun nombre magique).
- Commentaires, documentation et messages de commit en français ; commits au
  format Conventional Commits (`feat(sondages): refuser un second vote (R1)`).

## Conséquences

- Positives : un mot du contrat se retrouve tel quel dans le domaine, les tests
  et l'interface ; les tests se lisent comme les règles (`R1 — refuse un second
vote dans le même sondage`).
- Négatives : le mélange des deux langues dans un même nom. Accepté : la frontière
  est nette (métier ou technique), et elle est écrite ici.
- Pas d'accents dans les identifiants pour éviter les soucis d'encodage et de
  saisie ; les accents restent dans les textes.
