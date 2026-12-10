# 0023. L'export des données : une archive ZIP préparée par le worker

- Statut : accepté
- Date : 2026-12-10
- Décideurs : Nayan

## Contexte et problème

Lignes 17 et 18 (R17, droit à la portabilité) : la demande répond 202, l'état
se suit sur `/exports/{id}`, une archive ZIP se télécharge par URL signée,
« valable 7 jours » (écran 12). Que contient l'archive, qui la fabrique, et
comment éviter les doublons ?

## Options envisagées

1. Fabriquer l'archive pendant la requête : lent, et la requête peut expirer.
2. Une tâche pg-boss `preparer-export` (ADR 0011) qui lit les données, écrit le
   ZIP dans le stockage, marque l'export prêt et envoie un e-mail.
3. Pour le ZIP : une bibliothèque (archiver, yazl) ou un écrivain maison
   (deflate et CRC de `node:zlib`, quelques fichiers JSON, sans ZIP64).

## Décision

Option 2, avec un écrivain ZIP maison.

- Contenu : `compte.json` (sans l'empreinte du mot de passe), `profil.json`,
  `preferences.json`, `sons.json` (avec toutes les versions), `projets.json`
  (avec la tracklist), `partages.json` (sans empreinte ni copie chiffrée du
  jeton) et un `LISEZMOI.txt`. Les champs sont choisis en liste blanche : un
  secret ajouté plus tard ne sort pas par défaut.
- Un seul export en préparation par compte : vérifié par le cas d'usage (409
  `export-en-cours`) et garanti par un index unique partiel en base.
- L'archive vit 7 jours ; une tâche de nuit l'efface, comme l'effacement d'un compte.
- Le ZIP ne contient que du texte de quelques kilo-octets : une centaine de lignes testées
  (relues par notre lecteur et par `unzip -t`) évitent une dépendance de plus
  à suivre (bloc 4, veille et mises à jour).

## Conséquences

- Positives : la requête répond tout de suite ; l'archive est rejouable et ne
  contient aucun secret ; une dépendance de moins.
- Négatives : les fichiers audio ne sont pas joints (taille, temps de
  préparation) : chaque version reste téléchargeable depuis le studio. Les
  commentaires et votes laissés par la personne sur les sons des autres ne
  sont pas encore exportés (aucun dépôt ne les liste par auteur). Ces deux
  limites sont notées dans les écarts (M6c).

## Liens

- `packages/core/src/application/exports/`, `packages/core/src/domain/exports/`,
  `packages/infra/src/services/archiveur-zip.ts`,
  `packages/infra/drizzle/0008_exporter-donnees.sql`, `apps/worker/src/consommateurs.ts`.
