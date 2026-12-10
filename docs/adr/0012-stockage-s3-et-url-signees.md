# 0012. Un stockage S3 privé, lu par URL signées de 5 minutes

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Les sons sont inédits : un fichier ne doit jamais être lisible sans passer par
l'API, qui vérifie le droit d'accès. Il faut pourtant que le navigateur lise
l'audio, la forme d'onde et la pochette sans que l'API relaie chaque octet.
Le brief prévoyait MinIO en local, dont le dépôt communautaire est archivé
depuis 2025 (voir ADR 0005).

## Options envisagées

1. Servir les fichiers par l'API (flux relayé).
2. Un bucket S3 privé et des URL présignées de courte durée.
3. Un bucket public avec des noms de fichiers impossibles à deviner.

## Décision

Option 2, avec RustFS en local (compatible S3) et le SDK AWS v3 :

- bucket privé, clés rangées par son :
  `sons/{sonId}/versions/{versionId}/original|ecoute.m4a|forme-onde.json`,
  `sons/{sonId}/pochette` ; supprimer un son vide son dossier ;
- URL `GET` présignées valables 300 s, calculées à chaque lecture d'une
  ressource par l'API, après le contrôle d'accès ;
- deux points d'accès : `S3_ENDPOINT` pour les échanges serveur à serveur,
  `S3_URL_PUBLIQUE` pour signer des liens que le navigateur peut joindre ;
- une règle CORS en lecture seule pour l'origine du front, posée par
  `deploy/stockage/creer-bucket.sh` ;
- l'import arrive par l'API, en flux, jamais en entier en mémoire : le
  fichier est écrit sur le disque, sa signature et sa durée sont vérifiées,
  puis il est déposé dans le bucket.

## Conséquences

- Positives : l'API ne relaie aucun octet à la lecture ; un lien fuité expire
  vite ; n'importe quel fournisseur S3 convient en production.
- Négatives : un lien reste valable 5 min pour qui l'a récupéré, même après
  une révocation ; c'est accepté et documenté (M3, révocation). RustFS
  n'accepte que la région `us-east-1` à la création du bucket.

## Liens

- `packages/infra/src/services/stockage-s3.ts`, `deploy/stockage/creer-bucket.sh`,
  `packages/core/src/domain/versions/version.ts` (`clesStockage`) ; ADR 0005.
