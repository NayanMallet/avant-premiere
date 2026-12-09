# Écarts relevés entre le contrat v1.1, la maquette et le brief

Relevés le 9 décembre 2026 en lisant les 9 onglets de la table et les 17 écrans.
Ordre de priorité : **contrat > maquette > brief**. Le contrat OpenAPI applique
la v1.1 à la lettre, sauf les précisions de la partie 2, toutes vérifiées par le
test de conformité.

## 1. Questions ouvertes (à trancher par Nayan)

| #   | Écart                                                                                                                                                        | Proposition                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Écran 7 : « jusqu'à 2 Go par fichier », ALAC accepté. Contrat (38) : 200 Mo, WAV, MP3, FLAC, AIFF.                                                           | Garder 200 Mo et corriger la maquette ; ALAC (dans un M4A) en V2.                                                          |
| Q2  | Écran 12 : « Écoutes par personne » (illimitées, 3, 10). Contrat : `ecoutesMax` compté par partage.                                                          | Garder le compte par partage (plus simple, déjà dans R10) et renommer le réglage.                                          |
| Q3  | Écran 2 : classement « trié par taux d'écoute complète ». Contrat (51) : critères `global`, `retention`, `reecoutes`, `votes`.                               | Ajouter `ecoute_complete` aux critères en v1.2.                                                                            |
| Q4  | Lignes 65, 70 et 71 : `410 partage-expire` sans `410 partage-revoque` (ni `ecoutes-max-atteint`).                                                            | Ajouter les deux autres 410 en v1.2, comme sur 57 et 61.                                                                   |
| Q5  | Écran 1 : l'invité voit la carte de chaleur des réécoutes. Aucun point d'entrée ne la lui donne (les statistiques sont réservées au propriétaire).           | Ajouter `lecturesParPassage` (soumis à R4) à `GET /partages/{jeton}` ou à `GET /sons/{id}`.                                |
| Q6  | Écran 15 : l'inscription demande un « Nom d'artiste ». Contrat (1) : `prenom`.                                                                               | Accepter `nomScene` (facultatif) pour un artiste.                                                                          |
| Q7  | Écran 3 : chiffre « Réécoutes : 58 ». Contrat (75) : pas de champ `reecoutes` dans les statistiques d'un son (présent dans la comparaison et le classement). | Ajouter `reecoutes` à la réponse de 75.                                                                                    |
| Q8  | Ligne 1 : `jetonInvite` dans le corps, alors que le jeton d'appareil vit dans un cookie httpOnly que le front ne peut pas lire.                              | Le contrat le décrit comme l'identifiant de l'invité (`i_…`), pris en compte seulement s'il correspond au cookie présenté. |
| Q9  | Licence du projet : à choisir (le contrat et `package.json` disent « tous droits réservés » en attendant).                                                   | Ajouter un fichier `LICENSE`.                                                                                              |

## 2. Précisions apportées par le contrat OpenAPI (à reporter en v1.2)

- **422 `valeurs-invalides`** déclaré sur chaque opération qui reçoit un corps
  JSON validé par schéma, même quand la ligne ne le cite pas (2, 19, 58, 61, 63,
  64, 71, 72 ; V2 : 79, 84). Liste tenue dans `test/conformite-table.test.ts`.
- **Erreurs génériques** de l'onglet Erreurs déclarées partout où elles
  s'appliquent : 400, 406, 415, 429, 500.
- **Identifiants des exemples** : `so-12` devient `so_01jfq8m4w6x2t9r3k5n7p00012`
  (TypeID non devinable). Le jeton d'exemple passe de 20 à 22 caractères :
  20 caractères base64url ne font que 120 bits, sous le minimum de 128.
- **Préférences de notification** : aux trois événements du contrat s'ajoutent
  ceux de l'écran 12 (`premiereEcoute`, `lienBientotExpire`, `resumeHebdomadaire`),
  que le « … » de la ligne 14 laissait ouverts.
- **`PUT /projets/{id}/sons`** : la liste est envoyée dans `{ "sons": [...] }`,
  comme `PUT /sons/{id}/ordre-versions` envoie `{ "versions": [...] }`.
- **Tri des listes** : valeurs utiles de la maquette ajoutées (`titre`,
  `-ecoutes` pour les sons ; `titre` pour les projets).
- **Statistiques et classement** : en-têtes `ETag` et `Cache-Control` documentés.
- **Version principale** créée par `POST /sons` : libellé par défaut, à renommer
  par `PATCH /versions/{id}` (le contrat ne prévoit pas de champ pour le choisir).

## 3. Cohérences vérifiées (pas d'écart)

- Les ressources privées sans 401 dans la table répondent 404 à un anonyme :
  c'est la règle « 404 jamais 403 », pas un oubli.
- `403 acces-refuse` sur 75 (statistiques) vise un proche qui voit le son mais
  pas ses chiffres : l'existence du son lui est déjà connue.
