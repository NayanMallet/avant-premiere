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
| Q10 | Lignes 69 à 71 : un proche ne peut pas savoir pour quelle option il a voté (le `Vote` n'est rendu qu'à la création).                                         | Ajouter `monVote` (`optionId`) à `GET /sondages/{id}` pour un votant.                                                      |
| Q11 | Ligne 16 et écran 16 (bibliothèque) : un élément ne porte ni jeton ni lien de partage, alors que l'écoute passe par le lien (R10, R11).                      | Résolu autrement (M7a) : l'écran 16 est l'accueil du proche sur son lien, pas la bibliothèque d'un compte.                 |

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

## 3. Choix faits en M1 (comptes et sessions)

| #   | Écart                                                                                                     | Choix retenu                                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1a | Écran 15 bis : « 8 caractères minimum ». Contrat (`MotDePasse`) : 12 à 128.                               | Le contrat l'emporte : 12 caractères, règle cochée au fil de la saisie.                                                                                              |
| M1b | Écran 15 : « Mot de passe oublié ? ». Le contrat n'a pas de réinitialisation, seulement le lien (3 et 4). | Le lien renvoie vers la demande d'un lien de connexion (15 min, usage unique) ; le nouveau mot de passe se choisit ensuite dans les réglages (`PATCH /comptes/moi`). |
| M1c | Inscription : aucune confirmation de l'adresse e-mail.                                                    | Le contrat n'a pas d'opération de confirmation en V1 : l'inscription enchaîne `POST /comptes` puis `POST /sessions`.                                                 |
| M1d | Q6 (nom d'artiste) en attente.                                                                            | Le nom d'artiste est envoyé comme `prenom` ; les erreurs sur `prenom` s'affichent sur le champ « Nom d'artiste ».                                                    |
| M1e | Ligne 21 : un partage dont les écoutes sont épuisées.                                                     | `POST /invites` l'accepte : l'invité peut relire ses commentaires ; seule l'écoute sera refusée (410 en M4).                                                         |
| M1f | Table `partages` du schéma.                                                                               | Minimale en M1 (jeton, réglages d'accès) ; complétée en M4. Le nom de scène est lu dans `comptes.prenom` en attendant Q6.                                            |
| M1g | Ligne 3 : `POST /sessions/liens` répond toujours 202, que l'adresse existe ou non.                        | L'e-mail part avant la réponse : le temps de réponse peut trahir une adresse connue. Limite de 5 demandes par minute ; la file d'envoi (M3) supprimera l'écart.      |
| M1h | Journaux : l'adresse IP du client est écrite (limites de débit, enquêtes).                                | Gardée en M1 ; durée de conservation et pseudonymisation traitées avec le RGPD en M8.                                                                                |

## 4. Choix faits en M2 (sons, versions, import)

| #   | Écart                                                                                    | Choix retenu                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M2a | Q1 en attente : 200 Mo ou 2 Go, ALAC.                                                    | Le contrat l'emporte : 200 Mo, WAV, AIFF, FLAC et MP3, reconnus par leur signature binaire. Le texte de l'écran 7 suit le contrat.                            |
| M2b | Écran 7 : « Tu peux continuer sans attendre : les envois se terminent en arrière-plan ». | Les envois passent par la page : elle demande de rester ouverte jusqu'à la fin. La conversion, elle, continue en arrière-plan (worker).                       |
| M2c | Écran 7 : « Espace utilisé : 2,1 Go sur 5 Go ».                                          | Pas de quota dans le contrat (ligne 15 « stockage » arrive en M6) : l'indicateur viendra avec l'écran 12.                                                     |
| M2d | Écrans 8 et 9 : pochettes générées, projets, sondages, comparaison des versions.         | Hors M2 : projets en M5, sondages en M4, comparaison en M5. Seuls l'import d'une pochette JPG ou PNG (5 Mo) et les champs de `ModificationSon` sont branchés. |
| M2e | Écrans 8 et 9 : artistes et tags saisis en pastilles (« Entrée ou virgule »).            | Champs texte séparés par des virgules, plus simples à rendre accessibles ; les pastilles pourront venir sans changer l'API.                                   |
| M2f | Écran 9 : sections (intro, couplet…) avec leur temps de début.                           | Acceptées par l'API (R : dans la durée du son) ; leur saisie à l'écran arrive avec les statistiques par section (M5).                                         |
| M2g | Brief : `audiowaveform` pour la forme d'onde.                                            | Non empaqueté dans Alpine ni Debian : la forme d'onde est calculée par une fonction pure du core, au même format JSON (ADR 0013).                             |
| M2h | Ligne 38 : un fichier dont la conversion échoue.                                         | Trois essais espacés (pg-boss), puis la version passe en `echec` avec un message lisible ; l'artiste remplace le fichier (ADR 0011).                          |
| M2i | Une version ajoutée dont le fichier est refusé (durée, R5).                              | Le front la supprime aussitôt (`DELETE /versions/{id}`) : pas de version vide laissée dans la liste.                                                          |
| M2j | Brief : MinIO en local.                                                                  | RustFS (MinIO communautaire archivé, ADR 0005) ; il n'accepte que la région `us-east-1` à la création du bucket (ADR 0012).                                   |

## 5. Choix faits en M3 (partages et écoutes)

| #   | Écart                                                                            | Choix retenu                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M3a | Q2 en attente : écoutes « par personne » (écran 12) ou `ecoutesMax` par partage. | Le contrat l'emporte : le compte est tenu par partage, décrémenté par une requête conditionnelle (ADR 0015).                                                                                |
| M3b | Q4 en attente : 61 et 62 sans `410 partage-revoque`.                             | `PATCH /ecoutes/{id}` (changer de version) répond aussi 410 quand le lien a été coupé pendant l'écoute : sinon un lien désactivé resterait écoutable. À ajouter au contrat en v1.2 avec Q4. |
| M3c | Ligne 55 : cible `son`, `projet` ou `sondage`.                                   | Seul le son se partage en M3 ; projet (M5) et sondage (M4) répondent 404 `ressource-introuvable` en attendant leur jalon.                                                                   |
| M3d | Écran 4 : réglages par défaut repris des préférences de l'artiste (écran 12).    | Valeurs fixes de l'écran 4 (7 jours, 50 écoutes, commentaires, anonymat et avis à l'aveugle activés) jusqu'aux réglages de M6.                                                              |
| M3e | Ligne 59 : l'artiste est prévenu d'une demande de nouveau lien.                  | La demande est enregistrée et listée par l'API (ligne 60) ; la notification et son écran arrivent avec le tableau de bord (M5).                                                             |
| M3f | Ligne 61 : qui peut écouter.                                                     | Tout compte connecté (artiste ou auditeur) et tout invité du partage ; un visiteur sans identité devient invité au premier « Écouter » (ADR 0007).                                          |
| M3g | Le brief ne dit rien du stockage du jeton de partage.                            | Empreinte SHA-256 et copie chiffrée AES-256-GCM ; clé `CLE_CHIFFREMENT_JETONS` obligatoire en production, clé de développement publique sinon (ADR 0014).                                   |
| M3h | Écran 1 : forme d'onde cliquable et carte de chaleur des réécoutes.              | Curseur de position accessible au clavier en M3 ; la forme d'onde (déjà calculée en M2) et la carte de chaleur (Q5) viennent avec les statistiques (M5).                                    |

## 6. Choix faits en M4 (commentaires et sondages)

| #   | Écart                                                              | Choix retenu                                                                                                                                                      |
| --- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M4a | Lignes 65 à 71 : aucun jeton de partage dans les requêtes d'avis.  | L'accès se déduit de l'identité (invité rattaché à son partage, compte rattaché aux partages écoutés) ; un proche ne voit que les avis de son partage (ADR 0016). |
| M4b | Ligne 55 : un partage dont la cible est un sondage.                | Le sondage voyage avec un partage de son (`sondageId`, écran 4) ; la cible `sondage` reste en 404 jusqu'à la page de sondage seule (M6).                          |
| M4c | Q10 en attente : quel est mon vote ?                               | Le lien `changerVote` signale un vote existant ; le front retient l'option choisie le temps de la visite.                                                         |
| M4d | Lignes 70 et 71 : l'artiste vote-t-il sur son propre sondage ?     | Non : `403 acces-refuse`, sans quoi il fausserait ses propres résultats (ADR 0017).                                                                               |
| M4e | Ligne 67 : valeurs par défaut de `aveugle` et `resultatsVisibles`. | `aveugle: false` et `apres_vote`, comme l'interrupteur de l'écran 14.                                                                                             |
| M4f | Ligne 66 sur un lien coupé ; ligne 69 sur un lien coupé.           | Lire les commentaires répond 404 (R11) ; lire le sondage répond 410 avec le slug du lien (R10), comme l'écoute.                                                   |
| M4g | Écran 1 : un proche peut supprimer son commentaire.                | Le contrat ne dit pas à l'invité lesquels sont les siens : l'API sait supprimer (auteur ou artiste), le bouton attend `estAuteur` en v1.2.                        |
| M4h | Écran 1 : forme d'onde réelle sous le lecteur.                     | Frise en barres stables tirées de la version, curseur accessible par-dessus ; la forme d'onde calculée (M2) sera servie aux proches avec les statistiques (M5).   |
| M4i | Ligne 65 : aucune limite de débit dédiée.                          | 30 commentaires par minute et par adresse, comme les autres écritures sensibles.                                                                                  |

## 7. Choix faits en M5 (projets et statistiques)

| #   | Écart                                                                                                                | Choix retenu                                                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M5a | Le contrat nomme les chiffres (écoute complète, réécoutes, rétention, pic) sans les définir.                         | Définitions écrites et testées dans le domaine (ADR 0018) : 90 % de la durée couverts, recouvrement d'au moins 1 s, fenêtre de 15 s.                                                                                                   |
| M5b | Q7 en attente : pas de `reecoutes` sur la ligne 75.                                                                  | L'écran 3 additionne les réécoutes de la comparaison des versions (ligne 76), qui les porte.                                                                                                                                           |
| M5c | Q3 en attente : écran 2 trié par écoute complète.                                                                    | Les quatre critères du contrat ; « global » par défaut, la colonne « Écoute complète » reste affichée.                                                                                                                                 |
| M5d | Ligne 51 : que deviennent les sons écartés au classement ?                                                           | Ils n'y entrent pas ; ils restent dans la liste du projet avec leur décision.                                                                                                                                                          |
| M5e | R8 : ce que bloque une tracklist validée.                                                                            | La liste des sons et leurs décisions (409) ; le titre, la date et la pochette restent modifiables (ADR 0019).                                                                                                                          |
| M5f | M3c : partager un projet (cible `projet`) et l'écran 5 « projet partagé ».                                           | Livrés : sons non écartés et prêts, dans l'ordre, 40 au plus, relus à chaque ouverture (ADR 0020) ; « Tout écouter dans l'ordre » enchaîne les sons.                                                                                   |
| M5g | M4h et Q5 : forme d'onde réelle et carte de chaleur pour les proches.                                                | Forme d'onde livrée (M5k). La carte de chaleur reste réservée à l'artiste (écran 3) tant que Q5 n'est pas tranchée : aucun point d'entrée ne la donne aux proches.                                                                     |
| M5i | Contrat (Cible) : `id` de 29 caractères au moins, alors qu'un identifiant de projet `p_` en compte 28.               | Bornes corrigées à 28-29 (correctif du contrat, à reporter en v1.2) ; sans lui, un projet ne pouvait pas être partagé (422).                                                                                                           |
| M5j | Ligne 57 : lien `commentaires` d'un projet partagé.                                                                  | Gabarit RFC 6570 `/v1/sons/{sonId}/commentaires`, complété par le son écouté.                                                                                                                                                          |
| M5k | Ligne 39 : la sécurité `invite` est déclarée sur `GET /versions/{id}`, mais la lecture restait réservée à l'artiste. | Un proche lit les versions prêtes des sons que son lien lui ouvre, avec `formeOndeUrl` ; le lecteur la charge après le premier « Écouter » (le proche n'a pas d'identité avant). CORS du stockage : `deploy/stockage/creer-bucket.sh`. |
| M5h | Écrans 2 et 3 : graphiques.                                                                                          | Barres et courbe décoratives (`aria-hidden`) doublées d'un tableau de données dépliable, lu par les lecteurs d'écran.                                                                                                                  |

## 8. Choix faits en M6 (compte, réglages, RGPD, profil public)

| #   | Écart                                                                                                                   | Choix retenu                                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M6a | Lignes 11 à 14 : pas de 403 pour un auditeur.                                                                           | Tout compte connecté a des préférences ; un auditeur garde les valeurs par défaut sans effet visible.                                                                               |
| M6b | M3d : les réglages par défaut d'un son et d'un lien.                                                                    | Résolu : `CreerSon` et `CreerPartage` partent des préférences (écran 12), le formulaire de l'écran 4 aussi ; « Écoutes par lien » plutôt que « par personne » (Q2).                 |
| M6c | Ligne 8 : la maquette propose un lien de réinitialisation, le contrat un changement par ancien et nouveau mot de passe. | Le contrat l'emporte ; les autres sessions sont fermées après le changement.                                                                                                        |
| M6d | Écran 12 : notification « Demande de nouveau lien » absente de la maquette, présente au contrat (`demandeDeLien`).      | Ajoutée à la liste des notifications de l'écran.                                                                                                                                    |
| M6e | Lignes 17 et 18 : contenu de l'archive non décrit ; pas de 401 sur la ligne 18.                                         | JSON sans secrets, sans fichiers audio ni avis laissés sur les sons des autres (ADR 0023) ; suivre un export sans session répond 404, comme l'export d'un autre compte.             |
| M6f | Ligne 19 : « compte désactivé tout de suite ».                                                                          | Connexion conservée (pour annuler), liens coupés avec un motif dédié, page publique cachée ; l'annulation ne rouvre que ces liens (ADR 0022).                                       |
| M6g | Ligne 15 : d'où viennent les tailles.                                                                                   | Mesurées dans le stockage objet à chaque lecture (ADR 0021) ; limite fixe de 5 Go.                                                                                                  |
| M6h | Écran 11 : l'artiste ne peut pas retrouver l'adresse de sa propre page (aucune opération ne la donne).                  | `Compte.artiste` (`ArtisteResume` ou null) ajouté au contrat, facultatif et rétrocompatible (à reporter en v1.2).                                                                   |
| M6i | Ligne 23 : `?jeton=` « voir comme un invité » (résolu par M7g).                                                         | Accepté mais sans effet en V1 : la page ne montre que ce qui est public ; l'aperçu de l'écran 11 propose « Moi » et « Visiteur ». L'écoute d'un inédit passe toujours par son lien. |
| M6j | Lignes 27 et 28 : pas de 403 pour un auditeur.                                                                          | `403 acces-refuse` (comme la ligne 26), seule réponse honnête pour un compte sans page ; à ajouter au contrat en v1.2.                                                              |
| M6k | Ligne 24 : `publieLe` obligatoire, alors qu'un son public peut ne pas avoir de date.                                    | Date de création à défaut ; seuls les sons publics, ou programmés et arrivés à date, dont la version principale est prête, sont listés.                                             |
| M6l | Ligne 16 : bibliothèque d'un auditeur (écran 16).                                                                       | Livrée côté API (sons écoutés, dernière position, tri) ; l'écran 16 est servi par M7a, la ligne 16 reste sans écran en V1.                                                          |

## 9. Choix faits en rapprochant l'application de la maquette

| #   | Écart                                                                                                                                                | Choix                                                                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M7a | Écran 16 : « Invité qui revient » est un proche sans compte qui rouvre son lien ; la ligne 16 (bibliothèque) exige un compte.                        | `PartageOuvert.suivi` (ligne 57, ADR 0024) : reprise, écoute complète, commentaires et vote de la personne reconnue par son cookie d'invité ou sa session ; null sinon. Réponse en `private, no-store`.   |
| M7b | Plusieurs listes du contrat ne portaient pas la pochette que la maquette affiche (sons, projets, liens, profil).                                     | `pochetteUrl` obligatoire et nullable sur `SonResume`, `ProjetResume`, `SonDuProjet`, `SonPartage`, `CibleSon`, `CibleProjet`, `SonPublic`, `ProjetPublic`, `ProchaineSortie`.                            |
| M7c | Écran 3 et mini-lecteur : l'artiste écoute ses versions, mais aucune opération V1 ne lui donne d'URL audio (le téléchargement, ligne 85, est en V2). | `Version.ecouteUrl` obligatoire et nullable (ligne 39 et suivantes) : URL signée de courte durée pour le propriétaire seulement, null pour un proche, qui écoute par son lien.                            |
| M7d | Écran 6 : chiffres, forme d'onde, pic et projet de chaque son ; EP et albums mêlés aux sons par date.                                                | `SonResume.creeLe` et `SonResume.apercu` (ligne 30), `ProjetResume.visibilite` et `ProjetResume.creeLe` (ligne 46), obligatoires (ADR 0026).                                                              |
| M7e | Nayan : les liens désactivés, expirés ou épuisés restent dans la liste ; aucune opération ne les supprime.                                           | `DELETE /partages/{jeton}` (ligne 87, table v1.2) : suppression logique d'un lien inactif, 409 `partage-encore-valide` sinon ; écoutes, avis et 410 du proche conservés (ADR 0027).                       |
| M7f | Écran 5 : nombre de commentaires par son et carte du sondage joint ; la ligne 57 ne les donne pas.                                                   | `SonPartage.commentaires` et `CibleSon.commentaires` (null si le lien ferme les commentaires), `PartageOuvert.sondage` (résumé du sondage joint ou null), obligatoires (table v1.2).                      |
| M7g | Écran 11 : vue « invitée » ; Nayan veut aussi écouter les sons publics depuis la page de l'artiste, où l'on arrive par son nom dans un partage.      | `Artiste.partageAvecToi` (ligne 23 avec `?jeton=`, facultatif, null sans dire pourquoi, `private, no-store`) et `SonPublic.ecouteUrl` (ligne 24, URL signée, écoute non comptée) ; M6i résolu (ADR 0028). |

## 10. Cohérences vérifiées (pas d'écart)

- Les ressources privées sans 401 dans la table répondent 404 à un anonyme :
  c'est la règle « 404 jamais 403 », pas un oubli.
- `403 acces-refuse` sur 75 (statistiques) vise un proche qui voit le son mais
  pas ses chiffres : l'existence du son lui est déjà connue.
