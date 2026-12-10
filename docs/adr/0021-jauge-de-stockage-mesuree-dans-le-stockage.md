# 0021. La jauge de stockage est mesurée dans le stockage objet

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

La ligne 15 (écrans 7 et 12) montre l'espace occupé par l'artiste, réparti en
sons originaux, versions d'écoute et pochettes, sur une limite de 5 Go. Où
lire ces tailles ?

## Options envisagées

1. Un compteur en base, tenu à jour à chaque dépôt et à chaque suppression.
2. Les tailles des fichiers notées en base à chaque dépôt, additionnées à la lecture.
3. Lister les objets du stockage (ListObjectsV2) sous les dossiers de l'artiste
   à chaque lecture, et classer chaque clé (`…/original`, `…/pochette`, le reste).

## Décision

Option 3.

- Le stockage est la seule source qui ne peut pas dériver : un dépôt interrompu,
  une conversion rejouée ou une suppression partielle restent comptés juste.
- Aucune colonne à migrer ni à maintenir dans chaque cas d'usage.
- Le classement des clés est une fonction pure du domaine (`mesurerStockage`),
  testée sans stockage.

## Conséquences

- Positives : chiffres exacts ; rien à réparer si un traitement échoue.
- Négatives : une lecture fait un appel de listage par son et par projet ; le
  coût croît avec le catalogue. Si la jauge devient lente, un cache par
  artiste (quelques minutes) suffira, sans changer la source.

## Liens

- `packages/core/src/domain/stockage/stockage.ts`,
  `packages/core/src/application/stockage/lire-stockage.ts`,
  `packages/infra/src/services/stockage-s3.ts` (`mesurer`), ADR 0012.
