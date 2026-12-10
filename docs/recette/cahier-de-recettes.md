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

## Rejouer la recette

```sh
pnpm test                                               # unitaires et API
pnpm --filter @avant-premiere/infra test:integration    # PostgreSQL, RustFS, ffmpeg réels
pnpm --filter @avant-premiere/e2e e2e                   # parcours et accessibilité
```

Le résultat de chaque exécution est visible dans la CI de la PR du jalon ; un
échec ouvre une fiche d'anomalie ([processus](../maintenance/anomalies.md)).
