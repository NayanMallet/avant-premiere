# Cahier de recettes

Chaque scénario décrit une attente fonctionnelle, son résultat attendu et le
test automatisé qui la vérifie à chaque intégration. Une ligne sans test
automatisé est rejouée à la main avant chaque livraison. Les numéros de ligne
renvoient à la table du contrat v1.1 ; R*n* aux règles métier.

Types : **F** fonctionnel · **S** sécurité · **A** accessibilité · **I** intégration technique.

Fichiers de test : `api/…` = `apps/api/test/`, `core/…` = `packages/core/src/`,
`infra/…` = `packages/infra/test/integration/`, `web/…` = `apps/web/test/`,
`e2e/…` = `tests/e2e/specs/`.

## Comptes et sessions (M1)

| #     | Type | Scénario                                                          | Résultat attendu                                                        | Test automatisé                                                        |
| ----- | ---- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| RC-01 | F    | Un artiste s'inscrit avec un mot de passe de 12 caractères        | 201, compte créé, il arrive connecté dans son studio                    | `api/comptes.test.ts`, `web/inscription.test.ts`, `e2e/compte.spec.ts` |
| RC-02 | F    | Inscription avec une adresse déjà utilisée                        | 409 `email-deja-utilise`, message sur le champ e-mail                   | `api/comptes.test.ts`                                                  |
| RC-03 | S    | Un champ hors contrat est envoyé à l'inscription                  | 422, le champ est refusé et non ignoré (OWASP API3)                     | `api/comptes.test.ts`                                                  |
| RC-04 | S    | Connexion avec un mauvais mot de passe, puis une adresse inconnue | Même réponse 401 `identifiants-invalides` dans les deux cas             | `api/sessions.test.ts`                                                 |
| RC-05 | S    | Connexion réussie                                                 | Cookie HttpOnly, Secure, SameSite=Lax ; jeton changé à chaque connexion | `api/sessions.test.ts`                                                 |
| RC-06 | F    | Lien de connexion demandé pour une adresse inconnue               | 202 comme pour une adresse connue                                       | `api/sessions.test.ts`                                                 |
| RC-07 | S    | Lien de connexion utilisé deux fois (R18)                         | 201 la première fois, 410 `lien-expire` ensuite                         | `api/sessions.test.ts`, `core/application/sessions/sessions.test.ts`   |
| RC-08 | F    | Déconnexion puis reconnexion                                      | 204, cookie effacé ; la reconnexion rouvre le studio                    | `api/sessions.test.ts`, `e2e/compte.spec.ts`                           |
| RC-09 | S    | Page du studio ouverte sans session                               | Renvoi vers la connexion, destination gardée                            | `web/connexion.test.ts`                                                |
| RC-10 | F    | Un proche ouvre un partage expiré ou révoqué (R10)                | 410, seul le nom de l'artiste est révélé                                | `api/invites.test.ts`                                                  |
| RC-11 | A    | Écrans de connexion et d'inscription, thèmes sombre et clair      | 0 violation axe (WCAG 2.2 A et AA)                                      | `e2e/compte.spec.ts`                                                   |

## Sons et versions (M2)

| #     | Type | Scénario                                                         | Résultat attendu                                                                     | Test automatisé                                                   |
| ----- | ---- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| RS-01 | F    | L'artiste importe un WAV depuis l'écran Importer                 | Un son privé est créé, le fichier envoyé (202), puis le son passe « Prêt »           | `api/versions.test.ts`, `web/sons.test.ts`, `e2e/sons.spec.ts`    |
| RS-02 | I    | Conversion du fichier par le worker                              | Copie AAC 256 kb/s rangée dans le stockage, forme d'onde JSON lisible par URL signée | `infra/audio.test.ts`, `core/application/audio/audio.test.ts`     |
| RS-03 | I    | Une tâche de conversion publiée deux fois pour la même version   | Une seule tâche en file                                                              | `infra/file.test.ts`                                              |
| RS-04 | F    | La conversion échoue trois fois                                  | La version passe en « Échec du traitement » avec un message lisible                  | `core/application/audio/audio.test.ts`                            |
| RS-05 | S    | Un fichier texte renommé en `.wav` est envoyé                    | 415 `format-audio-non-supporte` (signature binaire)                                  | `api/versions.test.ts`, `core/domain/fichiers/signatures.test.ts` |
| RS-06 | S    | Un fichier de plus de 200 Mo est envoyé                          | Refus dans le navigateur ; 413 `fichier-trop-lourd` côté API                         | `web/sons.test.ts`, `api/versions.test.ts`                        |
| RS-07 | F    | Une seconde version de même durée (à 1 s près) est ajoutée (R5)  | Version acceptée, convertie, listée après la principale                              | `core/domain/versions/version.test.ts`, `e2e/sons.spec.ts`        |
| RS-08 | F    | Une version de durée différente est ajoutée (R5)                 | 422 `duree-incompatible` ; la version vide est retirée                               | `api/versions.test.ts`, `web/sons.test.ts`, `e2e/sons.spec.ts`    |
| RS-09 | F    | Le fichier d'une version déjà écoutée est remplacé (R7)          | 409 `audio-deja-ecoute`, message sur la version                                      | `api/versions.test.ts`, `web/sons.test.ts`                        |
| RS-10 | F    | Supprimer la dernière version, puis la version principale        | 409 `derniere-version`, 409 `version-principale`                                     | `api/versions.test.ts`                                            |
| RS-11 | F    | Rendre public un son dont la principale n'est pas prête          | 409 `son-pas-pret`                                                                   | `api/sons.test.ts`, `core/domain/sons/son.test.ts`                |
| RS-12 | F    | Deux sons publics avec la même adresse                           | 409 `adresse-deja-prise`, erreur sur le champ « Adresse publique »                   | `api/sons.test.ts`, `web/sons.test.ts`, `infra/sons.test.ts`      |
| RS-13 | S    | Un artiste lit, modifie ou supprime le son d'un autre artiste    | 404, jamais 403 (OWASP API1)                                                         | `api/sons.test.ts`, `api/versions.test.ts`                        |
| RS-14 | S    | Un auditeur tente de créer un son                                | 403 `acces-refuse`                                                                   | `api/sons.test.ts`                                                |
| RS-15 | S    | Le fichier audio est lu sans passer par l'API                    | Accès refusé par le stockage ; seules des URL signées de 5 min sont servies          | `infra/stockage.test.ts`                                          |
| RS-16 | F    | Liste filtrée par visibilité, cherchée, triée et paginée         | Paramètres transmis à l'API, état vide explicite                                     | `api/sons.test.ts`, `web/sons.test.ts`                            |
| RS-17 | F    | Pochette PNG déposée ; puis un GIF                               | 200 et URL signée ; GIF refusé (415 côté API, message dans le navigateur)            | `api/sons.test.ts`, `web/sons.test.ts`                            |
| RS-18 | F    | Suppression d'un son après confirmation                          | 204, retour à la liste ; fichiers effacés du stockage                                | `api/sons.test.ts`, `web/sons.test.ts`                            |
| RS-19 | A    | Écrans Importer, Infos, Sons et Modifier, avec erreurs affichées | 0 violation axe ; focus sur le premier champ en erreur ; annonces `aria-live`        | `e2e/sons.spec.ts`, `web/sons.test.ts`                            |

## Partages et écoutes (M3)

| #     | Type | Scénario                                                                        | Résultat attendu                                                                       | Test automatisé                                                                            |
| ----- | ---- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| RP-01 | F    | L'artiste crée un lien privé pour un son prêt (écran 4)                         | 201, URL `/p/{jeton}` affichée prête à copier, lien listé « Actif »                    | `api/partages.test.ts`, `web/partages.test.ts`, `e2e/partage.spec.ts`                      |
| RP-02 | F    | Partager un son encore en traitement ; une expiration passée                    | 409 `son-pas-pret` ; 422 sur l'expiration                                              | `api/partages.test.ts`, `core/application/partages/partages.test.ts`                       |
| RP-03 | S    | Une copie de la base est consultée                                              | Le jeton n'y figure qu'en empreinte SHA-256 et chiffré en AES-256-GCM (ADR 0014)       | `packages/infra/src/services/services.test.ts`, `infra/partages.test.ts`                   |
| RP-04 | F    | Un proche ouvre le lien, sans compte                                            | Titre, artiste et versions prêtes ; aucune écoute comptée à l'ouverture                | `api/partages.test.ts`, `web/ecoute.test.ts`, `e2e/partage.spec.ts`                        |
| RP-05 | F    | Il appuie sur « Écouter »                                                       | Invité créé, écoute ouverte (201), lecture d'une URL signée ; le lien affiche 1 écoute | `api/partages.test.ts`, `web/ecoute.test.ts`, `e2e/partage.spec.ts`                        |
| RP-06 | F    | Il change de version en pleine écoute                                           | Même position, nouvelle URL ; les passages de l'ancienne version sont envoyés avant    | `web/ecoute.test.ts`, `e2e/partage.spec.ts`                                                |
| RP-07 | I    | Deux écoutes simultanées sur un lien à une écoute restante (R10)                | Une seule réussit ; l'autre reçoit 410 `ecoutes-max-atteint`                           | `infra/partages.test.ts`, `api/partages.test.ts`                                           |
| RP-08 | I    | Un segment renvoyé après une coupure réseau, même en parallèle (R13)            | Enregistré une fois : 201 puis 204 ; contenu différent : 409 `segment-different`       | `infra/partages.test.ts`, `core/application/ecoutes/ecoutes.test.ts`, `web/ecoute.test.ts` |
| RP-09 | F    | Un segment déborde de la durée du son                                           | 422 `position-hors-duree`                                                              | `api/partages.test.ts`                                                                     |
| RP-10 | F    | L'artiste désactive le lien ; le proche recharge (écran 13)                     | 201 puis 409 `partage-deja-revoque` ; le proche voit « Nayan a désactivé ce lien »     | `api/partages.test.ts`, `web/ecoute.test.ts`, `e2e/partage.spec.ts`                        |
| RP-11 | F    | Le proche demande un nouveau lien                                               | 202 pour un lien coupé, 409 pour un lien encore valide ; erreurs affichées par champ   | `api/partages.test.ts`, `web/ecoute.test.ts`, `e2e/partage.spec.ts`                        |
| RP-12 | S    | Un jeton inconnu ; l'écoute d'un autre auditeur ; un partage d'un autre artiste | 404 sans rien révéler de la cible (OWASP API1)                                         | `api/partages.test.ts`, `web/ecoute.test.ts`                                               |
| RP-13 | S    | Demandes de nouveau lien en rafale                                              | 429 au-delà de 5 par minute                                                            | `api/http.test.ts`                                                                         |
| RP-14 | A    | Écrans Partager, Écouter (en lecture) et lien désactivé                         | 0 violation axe ; curseur de position annoncé en minutes et secondes                   | `e2e/partage.spec.ts`, `web/ecoute.test.ts`                                                |

## Commentaires et sondages (M4)

| #     | Type | Scénario                                                                                  | Résultat attendu                                                                                            | Test automatisé                                                                                                  |
| ----- | ---- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| RA-01 | F    | Un proche choisit « Sous ton prénom » puis commente l'instant écouté                      | Choix jamais présélectionné ; 201 ; commentaire listé à sa position, sur sa version                         | `core/application/commentaires/commentaires.test.ts`, `api/avis.test.ts`, `web/avis.test.ts`, `e2e/avis.spec.ts` |
| RA-02 | F    | Un lien à l'aveugle, avant puis après l'avis du proche (R4)                               | Liste vide et message d'attente ; les commentaires des autres apparaissent après un commentaire ou un vote  | `core/…/commentaires.test.ts`, `api/avis.test.ts`, `web/avis.test.ts`, `e2e/avis.spec.ts`                        |
| RA-03 | F    | Un commentaire hors de la durée du son ; un texte vide ou de plus de 500 caractères       | 422 sur le champ en cause (R14, R20)                                                                        | `core/…/commentaires.test.ts`, `api/avis.test.ts`                                                                |
| RA-04 | S    | Un proche d'un autre partage, un lien coupé, un commentaire sur un lien sans commentaires | Il ne voit pas les avis d'un autre cercle ; 404 en lecture, 410 en écriture ; 403 `commentaires-desactives` | `core/…/commentaires.test.ts`, `api/avis.test.ts`, `web/avis.test.ts`                                            |
| RA-05 | F    | Supprimer un commentaire : son auteur, l'artiste, un tiers                                | 204 pour l'auteur et l'artiste ; 403 pour un tiers qui le voit, 404 sinon                                   | `core/…/commentaires.test.ts`, `api/avis.test.ts`                                                                |
| RA-06 | F    | L'artiste crée un sondage de 2 à 4 options (versions ou extraits) (écran 14)              | 201 ; erreurs résumées et annoncées avant envoi ; 422 pour une version non prête ou un extrait hors du son  | `core/application/sondages/sondages.test.ts`, `api/avis.test.ts`, `web/sondages.test.ts`, `e2e/avis.spec.ts`     |
| RA-07 | F    | Il joint le sondage à un lien de partage (écran 4)                                        | Le lien porte `sondageId` ; la carte « Sondage de … » s'affiche sous le lecteur                             | `api/avis.test.ts`, `web/partages.test.ts`, `e2e/avis.spec.ts`                                                   |
| RA-08 | F    | Un proche vote, puis change d'avis (R1)                                                   | 201 puis 200 ; jamais deux votes ; résultats montrés après le vote si l'artiste l'a permis                  | `core/…/sondages.test.ts`, `infra/avis.test.ts`, `api/avis.test.ts`, `web/avis.test.ts`, `e2e/avis.spec.ts`      |
| RA-09 | S    | Deux votes simultanés du même proche ; l'artiste vote sur son sondage                     | 409 `deja-vote` garanti par un index unique ; 403 pour l'artiste                                            | `infra/avis.test.ts`, `api/avis.test.ts`                                                                         |
| RA-10 | F    | Sondage à l'aveugle                                                                       | Options en lettres, ordre propre à chaque votant et stable                                                  | `core/domain/sondages/sondage.test.ts`, `api/avis.test.ts`                                                       |
| RA-11 | F    | L'artiste lit les résultats et clôt le sondage (écran 14)                                 | Pourcentages, option en tête ; après clôture, plus aucun vote (R2)                                          | `core/…/sondages.test.ts`, `api/avis.test.ts`, `web/sondages.test.ts`, `e2e/avis.spec.ts`                        |
| RA-12 | S    | Commentaires en rafale                                                                    | 429 au-delà de 30 par minute                                                                                | `api/http.test.ts`                                                                                               |
| RA-13 | A    | Écrans Écouter (avant et après l'avis), Sondages, Nouveau sondage                         | 0 violation axe ; fenêtre modale au focus piégé, fermée par Échap ; votes et publications annoncés          | `e2e/avis.spec.ts`, `web/avis.test.ts`, `web/sondages.test.ts`                                                   |

## Projets et statistiques (M5)

| #      | Type | Scénario                                                                                  | Résultat attendu                                                                                             | Test automatisé                                                                                                 |
| ------ | ---- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| RPJ-01 | F    | L'artiste crée un EP, y ajoute des sons et les range (écran 10)                           | 201 avec `Location` ; liste enregistrée dans l'ordre ; tableau de bord affiché                               | `core/application/projets/projets.test.ts`, `api/projets.test.ts`, `web/projets.test.ts`, `e2e/projets.spec.ts` |
| RPJ-02 | F    | Un projet « programmé » sans date de sortie ; un titre vide                               | 422 sur le champ en cause ; erreurs résumées avant envoi                                                     | `core/domain/projets/projet.test.ts`, `api/projets.test.ts`                                                     |
| RPJ-03 | S    | Le projet d'un autre artiste ; le son d'un autre dans ma liste ; un doublon               | 404 ; 422 `son-inconnu` ; 422                                                                                | `core/…/projets.test.ts`, `api/projets.test.ts`, `infra/projets.test.ts`                                        |
| RPJ-04 | F    | Retenir un son, valider la tracklist, tenter de la changer, déverrouiller (R8)            | Décision enregistrée ; 409 tant que validée ; sélecteurs désactivés ; modifiable après déverrouillage        | `core/…/projets.test.ts`, `api/projets.test.ts`, `web/projets.test.ts`, `e2e/projets.spec.ts`                   |
| RPJ-05 | F    | Valider sans son retenu                                                                   | 422 `aucun-son-retenu`                                                                                       | `core/…/projets.test.ts`                                                                                        |
| RPJ-06 | F    | Classement par critère (global, rétention, réécoutes, votes)                              | Scores sur 100 ; écartés exclus ; égalité départagée par l'ordre du projet                                   | `core/domain/statistiques/statistiques.test.ts`, `api/projets.test.ts`, `web/projets.test.ts`                   |
| RPJ-07 | F    | Moins de 5 proches ont écouté (R21)                                                       | `assezDeDonnees: false` ; message « Pas encore assez d'écoutes pour conclure. »                              | `core/…/statistiques.test.ts`, `web/projets.test.ts`, `e2e/projets.spec.ts`                                     |
| RPJ-08 | F    | Un proche écoute par un lien ; l'artiste ouvre les statistiques du son (écran 3)          | Écoute comptée ; écoute complète, réécoutes, rétention, pic et carte de chaleur calculés depuis les passages | `core/…/statistiques.test.ts`, `infra/projets.test.ts`, `api/projets.test.ts`, `e2e/projets.spec.ts`            |
| RPJ-09 | F    | Comparer 2 à 4 versions ; en demander 5                                                   | Chiffres par version, version en tête ; 422 au-delà de 4                                                     | `core/application/statistiques/statistiques.test.ts`, `api/projets.test.ts`                                     |
| RPJ-10 | I    | Statistiques relues dans la minute                                                        | `cache-control: private, max-age=60` et `ETag`                                                               | `api/projets.test.ts`                                                                                           |
| RPJ-11 | A    | Écrans Projets, Nouveau projet, tableau de bord, tracklist validée, statistiques d'un son | 0 violation axe ; graphiques doublés d'un tableau de données ; décisions annoncées                           | `e2e/projets.spec.ts`, `web/projets.test.ts`                                                                    |

## Rejouer la recette

```sh
pnpm test                                               # unitaires et API
pnpm --filter @avant-premiere/infra test:integration    # PostgreSQL, RustFS, ffmpeg réels
pnpm --filter @avant-premiere/e2e e2e                   # parcours et accessibilité
```

Le résultat de chaque exécution est visible dans la CI de la PR du jalon ; un
échec ouvre une fiche d'anomalie ([processus](../maintenance/anomalies.md)).
